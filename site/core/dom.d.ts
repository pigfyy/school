/* The DOM turns a number given as an attribute or style value into a string, and the weeks' drawing code (SVG
   coordinates, CSS custom properties) relies on it. */
interface Element { setAttribute(qualifiedName: string, value: string | number): void }
interface CSSStyleDeclaration { setProperty(property: string, value: string | number | null, priority?: string): void }
/* Clearing a timer that was never set (null) does nothing, as with undefined. */
declare function clearInterval(id: ReturnType<typeof setInterval> | null): void;
