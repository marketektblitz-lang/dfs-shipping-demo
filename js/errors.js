// A rule was broken (permission, state, validation). Shown to the user as a clear message, never a crash.
export class UserError extends Error { constructor(msg) { super(msg); this.name = 'UserError'; } }
export const fail = msg => { throw new UserError(msg); };
export const need = (cond, msg) => { if (!cond) fail(msg); };
