import app from "./app.js";

const port = 5000;

const server = app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
