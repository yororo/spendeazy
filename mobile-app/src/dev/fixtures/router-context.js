// Metro resolves this context only for an explicitly enabled development session.
export const ctx = require.context('./routes', true, /\.tsx$/u);
