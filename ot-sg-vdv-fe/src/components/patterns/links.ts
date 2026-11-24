/**
 * Text link with a full 44px tap target (ot-sg-brand `min-h-11`), so stacked links on a phone are not mis-tapped.
 * `self-start` keeps the target as wide as its text inside flex columns.
 */
export const tapLink =
  'inline-flex min-h-11 items-center self-start text-foreground underline-offset-4 hover:underline'
