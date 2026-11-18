<img src="assets/icon.svg" width="64" height="64" alt="">

# school

One study site for every course week (CSE 331, CSE 332), on Vercel with a Neon database and simple sign-in.
Written in TypeScript; each `site/**/*.ts` builds to the `.js` beside it, which the pages load.
See [CLAUDE.md](CLAUDE.md) for the layout and how to add a week.

```
bun install
bun run build                           # site/**/*.ts → .js (bun dev and bun check build too)
bun run typecheck                       # tsc over the whole repo
bun dev                                 # http://localhost:8400/ on the real database (--local: a scratch one)
bun test                                # the save and sign-in API
bun check                               # build, typecheck, then every posted week, desktop + phone
bun checks/cse332/w02/verify.ts         # a week's answers against real code
```
