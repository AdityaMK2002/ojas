export {};

declare global {
  namespace Express {
    interface Request {
      /** Set by attachUser when a valid access cookie is present. */
      user?: { id: string; role: "customer" | "admin" };
      /** Anonymous shopper id (cookie), used for guest carts. */
      sessionId?: string;
    }
  }
}
