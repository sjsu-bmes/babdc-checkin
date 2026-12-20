export type Attendee = {
  id: string;
  name: string;
  email: string | null;
  types: string[];
  sponsor_level: string | null;
  ticket_type: string | null;
  organization: string | null;
  checked_in_at: string | null;
  badge_picked_up_at: string | null;
  qr_emailed_at?: string | null;
};

export function label(value: string) {
  const words = value.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
