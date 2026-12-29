// foliate-js is untyped. These are the parts Mimir uses; nothing outside this package sees them.
declare module '*/foliate-js/view.js' {
  export const makeBook: (file: Blob) => Promise<import('./foliate-shapes.ts').FoliateBook>;
}
