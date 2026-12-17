import { html } from 'hono/html';

/**
 * Wrap a full HTML document (JSX) with the doctype.
 *
 * hono/jsx values are "html-escaped marked", so interpolating them into an
 * `html` template passes them through untouched — the same trick hono's own
 * jsx-renderer middleware uses.
 */
export const page = (content: string | Promise<string>) =>
  html`<!DOCTYPE html>${content}`;
