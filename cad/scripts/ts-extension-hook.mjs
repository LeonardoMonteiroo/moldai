// Lets `node --test` run the app's plain TypeScript modules, whose imports omit the ".ts"
// extension (the Angular build resolves them; plain Node needs the extension).
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[cm]?[jt]s$/.test(specifier)) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // Fall through to the normal resolution.
      }
    }
    return nextResolve(specifier, context);
  },
});
