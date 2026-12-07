/**
 * Lobby compatibility facade.
 *
 * Live room discovery and joining are handled by the Socket.IO multiplayer
 * service. This module keeps the small utility surface used by older screens
 * without ever fabricating offline rooms.
 */

export const INVITE_CODE_PATTERN = /^[A-Z0-9]{4,8}$/;

export { isMultiplayerConfigured } from './multiplayerService.js';

export function normaliseInviteCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/\s/g, '');
}

export function isValidInviteCode(code) {
  return INVITE_CODE_PATTERN.test(normaliseInviteCode(code));
}
