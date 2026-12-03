import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  ConfirmationDto,
  ConnexionClientDto,
  EmailDto,
  InscriptionDto,
  ReinitialisationDto,
  RenvoiCodeDto,
} from './auth-client.dto.js';
import { AuthClientService } from './auth-client.service.js';
import { optionsCookie } from './auth-visiteur.controller.js';
import { AuthVisiteurService } from './auth-visiteur.service.js';
import { cookieVisiteur, NOM_COOKIE_VISITEUR, verifierOrigine } from './garde-visiteur.js';
import type { RequeteVisiteur } from './garde-visiteur.js';

/** Limite anti force brute : 5 requêtes par minute et par adresse IP. */
const LIMITE = { default: { limit: 5, ttl: 60_000 } };

/** Espace client : inscription par e-mail avec code OTP, connexion, mot de passe oublié. */
@Controller('auth')
export class AuthClientController {
  constructor(
    private readonly clients: AuthClientService,
    private readonly sessions: AuthVisiteurService,
  ) {}

  /** POST /api/auth/inscription : envoie le code de confirmation par e-mail. */
  @Post('inscription')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE)
  inscription(@Body() dto: InscriptionDto, @Req() req: RequeteVisiteur) {
    verifierOrigine(req.headers.origin);
    return this.clients.inscrire(dto);
  }

  /** POST /api/auth/inscription/confirmer : crée le compte, attribue le shipping mark, connecte. */
  @Post('inscription/confirmer')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE)
  async confirmer(
    @Body() dto: ConfirmationDto,
    @Req() req: RequeteVisiteur,
    @Res({ passthrough: true }) res: Response,
  ) {
    verifierOrigine(req.headers.origin);
    const s = await this.clients.confirmerInscription(dto.email, dto.code);
    return this.poserSession(req, res, s);
  }

  /** POST /api/auth/code/renvoyer  { email, objet } */
  @Post('code/renvoyer')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE)
  renvoyer(@Body() dto: RenvoiCodeDto, @Req() req: RequeteVisiteur) {
    verifierOrigine(req.headers.origin);
    return this.clients.renvoyerCode(dto.email, dto.objet);
  }

  /** POST /api/auth/connexion  { email, mot_de_passe } */
  @Post('connexion')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE)
  async connexion(
    @Body() dto: ConnexionClientDto,
    @Req() req: RequeteVisiteur,
    @Res({ passthrough: true }) res: Response,
  ) {
    verifierOrigine(req.headers.origin);
    const s = await this.clients.connexion(dto);
    return this.poserSession(req, res, s);
  }

  /** POST /api/auth/mot-de-passe-oublie : 204 dans tous les cas. */
  @Post('mot-de-passe-oublie')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(LIMITE)
  async motDePasseOublie(@Body() dto: EmailDto, @Req() req: RequeteVisiteur) {
    verifierOrigine(req.headers.origin);
    await this.clients.motDePasseOublie(dto.email);
  }

  /** POST /api/auth/mot-de-passe/reinitialiser  { email, code, mot_de_passe } */
  @Post('mot-de-passe/reinitialiser')
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE)
  async reinitialiser(
    @Body() dto: ReinitialisationDto,
    @Req() req: RequeteVisiteur,
    @Res({ passthrough: true }) res: Response,
  ) {
    verifierOrigine(req.headers.origin);
    const s = await this.clients.reinitialiser(dto);
    return this.poserSession(req, res, s);
  }

  /** Remplace l'éventuelle session précédente de ce navigateur par la nouvelle. */
  private async poserSession(
    req: RequeteVisiteur,
    res: Response,
    s: Awaited<ReturnType<AuthClientService['connexion']>>,
  ) {
    await this.sessions.deconnexion(cookieVisiteur(req));
    res.cookie(NOM_COOKIE_VISITEUR, s.jeton, { ...optionsCookie(), expires: s.expire_le });
    return { utilisateur: s.utilisateur, methode: s.methode };
  }
}
