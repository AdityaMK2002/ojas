// Run by mongosh as the container healthcheck.
// - Initiates the single-node replica set the first time it finds the node uninitialised.
// - Exits 0 only once this node is the writable primary.
const hello = db.hello();

if (hello.isWritablePrimary) {
  quit(0);
}

if (!hello.setName) {
  try {
    rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "mongo:27017" }] });
  } catch (e) {
    print(e.message);
  }
}

quit(1);
