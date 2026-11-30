declare global {
  namespace Express {
    interface Request {
      officer?: {
        id: string;
      };
    }
  }
}

export {};
