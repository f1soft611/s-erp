export type FieldEntry = string | { label: string; hidden: true };

export const HIDDEN = (label: string): FieldEntry => ({ label, hidden: true });
