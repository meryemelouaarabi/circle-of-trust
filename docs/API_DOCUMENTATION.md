# Socket.IO API

Tous les évènements client→serveur utilisent un *ack* : `{ ok: true, ... }` ou `{ ok: false, error: CODE }`.

## Client → Serveur
| Évènement | Payload | Réponse |
|---|---|---|
| create_room | `{ username }` | `{ code, playerId, token }` |
| join_room | `{ username, code }` | `{ code, playerId, token }` |
| reconnect_player | `{ code, playerId, token }` | — |
| leave_room | — | — |
| player_ready | `{ ready: boolean }` | — |
| start_game | — (hôte) | — |
| place_bomb | `{ targetId }` (sélectionneur) | — |
| submit_guess | `{ guessedId }` (joueur ciblé) | — |
| play_again | — (hôte, fin de partie) | — |

## Serveur → Client
Publics (room): `player_joined`, `player_left`, `lobby_updated`, `game_started`, `round_started`, `bomb_placed`,
`guess_submitted`, `guess_result`, `player_eliminated`, `round_finished`, `game_finished`, `timer_updated`,
`player_reconnected`, `selection_timeout`.
Privés (un seul joueur): `room_created`, `private_selector_assigned` (sélectionneur), `private_target_notification` (cible),
`game_state` (vue personnalisée, source de vérité pour l'UI).

## Codes d'erreur
ROOM_NOT_FOUND, ROOM_FULL, GAME_STARTED, NAME_TAKEN, INVALID_NAME, INVALID_SESSION, NOT_HOST, NOT_ENOUGH_PLAYERS,
NOT_ALL_READY, BAD_STATE, NOT_SELECTOR, NOT_TARGET, INVALID_TARGET, INVALID_GUESS, TIME_EXPIRED, ALREADY_DONE,
RATE_LIMIT, BAD_PAYLOAD, NOT_IN_ROOM.
