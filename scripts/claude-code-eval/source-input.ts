// Shared by the fake source servers: an input the real adapter would refuse, answered as a 400.
export class InputError extends Error {}

export const bad = (message: string): never => {
  throw new InputError(message);
};
