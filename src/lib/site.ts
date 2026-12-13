/** Public, non-secret organisation details (from NEXT_PUBLIC_* env with safe defaults). */
export type Coordinator = { name: string; phone: string };

export function getCoordinators(): Coordinator[] {
  const list: Coordinator[] = [
    {
      name: process.env.NEXT_PUBLIC_COORDINATOR_NAME || "Yukesh",
      phone: process.env.NEXT_PUBLIC_COORDINATOR_PHONE || "9042494852",
    },
  ];
  if (process.env.NEXT_PUBLIC_COORDINATOR2_PHONE) {
    list.push({
      name: process.env.NEXT_PUBLIC_COORDINATOR2_NAME || "Coordinator",
      phone: process.env.NEXT_PUBLIC_COORDINATOR2_PHONE,
    });
  }
  return list;
}
