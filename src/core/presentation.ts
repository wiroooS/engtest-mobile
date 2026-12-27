export function displaySection(section: string): string {
  return section;
}

export function displayInstruction(value: string): string {
  return value.trim();
}

export function displayItemText(value: string): string {
  return value.trim();
}

export function attemptLabel(n: number | undefined): string {
  return "Uji ke-" + (n ?? "?");
}
