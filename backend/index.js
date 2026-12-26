import { env } from "./config/env.js";
import app from "./app.js";

const port = env.PORT;

app.listen(port, "0.0.0.0", () => {
  console.log(`App listening on port ${port}`);
});
