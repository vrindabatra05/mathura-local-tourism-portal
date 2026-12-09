const app = require('./app');
const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Tourism API running on http://localhost:${port}`));
