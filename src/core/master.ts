export type MasterItem = {
  id: string;
  section: string;
  code: string;
  name: string;
  criteria: string;
  instruction: string;
  marking: string;
  location: string;
  conditional: boolean;
};

export function masterRevision(source: string): number {
  const value = source.match(/@(\d+)$/);
  return value ? Number(value[1]) : 0;
}
