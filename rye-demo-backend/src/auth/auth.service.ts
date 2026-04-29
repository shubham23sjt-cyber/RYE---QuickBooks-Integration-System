import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import OAuthClient = require('intuit-oauth');
import { PrismaService } from '../prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  private oauthClient: any;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {
    this.oauthClient = new OAuthClient({
      clientId: process.env.QBO_CLIENT_ID || '',
      clientSecret: process.env.QBO_CLIENT_SECRET || '',
      environment: (process.env.QBO_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      redirectUri: process.env.QBO_REDIRECT_URI || '',
    });
  }

  // --- USER AUTH ---

  async register(data: any) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        name: data.name,
      },
    });

    return this.generateToken(user);
  }

  async login(data: any) {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateToken(user);
  }

  private generateToken(user: any) {
    const payload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      }
    };
  }

  // --- QBO OAUTH ---

  getConnectUrl() {
    return this.oauthClient.authorizeUri({
      scope: [(OAuthClient as any).scopes.Accounting, (OAuthClient as any).scopes.OpenId],
      state: 'rye-demo-state',
    });
  }

  async handleCallback(url: string, realmId: string) {
    console.log('--- OAUTH CALLBACK STARTED ---');
    try {
      console.log('1. Exchanging code for tokens...');
      const authResponse = await this.oauthClient.createToken(url);
      const tokenData = authResponse.getJson();
      console.log('✅ 2. Tokens Received Successfully!');
      
      console.log('3. Saving to Database...');
      await this.prisma.qBOConnection.upsert({
        where: { companyId: 'demo-company-id' },
        update: {
          realmId: realmId,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          tokenExpiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        },
        create: {
          companyId: 'demo-company-id',
          realmId: realmId,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          tokenExpiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        },
      });
      console.log('✅ 4. Database Updated! Connection is LIVE.');

      return { success: true };
    } catch (e) {
      console.error('❌ OAUTH ERROR:', e.message || e);
      throw e;
    }
  }
}
