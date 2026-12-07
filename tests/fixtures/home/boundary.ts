type Mode = "resolve" | "reject" | "defer" | "commit-reject" | "no-fetch";
type Operation = "freeze" | "refresh";
const modes = new Map<Operation, Mode>();
const calls: Array<{ operation: Operation; owner: string; date?: string }> = [];
const pending: Array<{
  operation: Operation;
  owner: string;
  resolve: () => void;
  reject: () => void;
}> = [];
const protectedDays = new Map<string, string>();
export const protectedDate = (owner: string) =>
  protectedDays.get(owner) ?? null;
async function request(operation: Operation, owner: string, date?: string) {
  calls.push({ operation, owner, date });
  const mode = modes.get(operation) ?? "resolve";
  if (mode === "reject") throw new Error(`Fixture ${operation} rejected`);
  if (mode === "defer")
    await new Promise<void>((resolve, reject) =>
      pending.push({
        operation,
        owner,
        resolve,
        reject: () => reject(new Error(`Fixture ${operation} rejected`)),
      })
    );
  if (operation === "freeze" && date) protectedDays.set(owner, date);
  if (mode === "commit-reject")
    throw new Error("Fixture response rejected after applying protection");
  return mode;
}
export const applyProtection = (owner: string, date: string) =>
  request("freeze", owner, date).then(() => undefined);
export const refreshBoundary = (owner: string) => request("refresh", owner);
export const boundaryControls = {
  configure: (operation: Operation, mode: Mode) => modes.set(operation, mode),
  settle: (
    operation: Operation,
    outcome: "resolve" | "reject",
    owner?: string
  ) => {
    const index = pending.findIndex(
      (p) => p.operation === operation && (!owner || p.owner === owner)
    );
    if (index < 0) throw new Error("No pending " + operation);
    const [entry] = pending.splice(index, 1);
    if (outcome === "resolve") entry.resolve();
    else entry.reject();
  },
  snapshot: () =>
    structuredClone({
      calls,
      pending: pending.map(({ operation, owner }) => ({ operation, owner })),
      protectedDays: [...protectedDays],
    }),
};
