import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { RoleAdmin } from '../generated/prisma/client.js';
import type { AdministrateurPublic } from './auth-admin.service.js';

export const CLE_PUBLIC = 'route-publique';
export const CLE_ROLES = 'roles-admin';

/** Route /api/admin/* accessible sans être connecté (ex. la connexion elle-même). */
export const Public = () => SetMetadata(CLE_PUBLIC, true);

/** Restreint une route admin à certains rôles (sans @Roles : admin et modérateur seulement). */
export const Roles = (...roles: RoleAdmin[]) => SetMetadata(CLE_ROLES, roles);

/** Tous les rôles du back-office (session, déconnexion…). */
export const TOUS_LES_ROLES = Object.values(RoleAdmin);

export interface RequeteAdmin extends Request {
  administrateur?: AdministrateurPublic;
  sessionAdmin?: { id: number; expire_le: Date };
}

/** Injecte l'administrateur connecté dans un paramètre de contrôleur. */
export const AdminConnecte = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<RequeteAdmin>().administrateur,
);
