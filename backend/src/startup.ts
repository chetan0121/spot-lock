type ServerStartup = {
  connectDatabase: () => Promise<void>;
  listen: () => void;
};

export async function startServer({
  connectDatabase,
  listen,
}: ServerStartup): Promise<void> {
  await connectDatabase();
  listen();
}
