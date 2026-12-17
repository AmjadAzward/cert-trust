export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { signinStorage } = await import('./lib/signinStorage');
    Reflect.set(globalThis, Symbol.for('certtrust.oauth'), signinStorage);
  }
}
