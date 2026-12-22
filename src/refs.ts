// How a parts list names things: a printed part of the library, and a page on the web.

// `<part id>@<revision>`.
export const PART_REF = /^([a-z0-9]+(?:-[a-z0-9]+)*)@([1-9]\d*)$/;

export function isHttpLink(text: string): boolean {
  return URL.canParse(text) && ['http:', 'https:'].includes(new URL(text).protocol);
}
