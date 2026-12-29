import pg from "pg";

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// A pool that tries again when the database is too busy to open a connection.
// Nothing has been sent at that point, so trying again can't save anything twice.
export class PatientPool extends pg.Pool {
  /** @param {import("pg").PoolConfig} options */
  constructor(options) {
    super({ connectionTimeoutMillis: 8000, ...options });
    this.on("error", (error) => console.error("Database connection dropped:", error.message)); // without this, a dropped idle connection stops the server
  }
  async #open() {
    for (const pause of [250, 750, 2000]) {
      try { return await super.connect(); } catch (error) {
        if (/password|authentication|does not exist/i.test(error.message)) throw error; // waiting won't fix these
        await wait(pause);
      }
    }
    return super.connect();
  }
  /** @param {any} [callback] @returns {any} */
  connect(callback) {
    const opened = this.#open();
    if (!callback) return opened;
    opened.then((client) => callback(undefined, client, client.release), (error) => callback(error, undefined, () => {}));
  }
}
