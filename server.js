const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('public/uploads'));

// Ensure the upload folder exists
if (!fs.existsSync('public/uploads')) fs.mkdirSync('public/uploads', { recursive: true });

// API: Load Database
app.get('/api/db', (req, res) => {
    const data = fs.readFileSync('database.json');
    res.json(JSON.parse(data));
});

// API: Save Database
app.post('/api/save', (req, res) => {
    fs.writeFileSync('database.json', JSON.stringify(req.body, null, 2));
    res.json({ success: true });
});

// Video Upload Configuration
const storage = multer.diskStorage({
    destination: 'public/uploads/',
    filename: (req, file, cb) => { cb(null, Date.now() + path.extname(file.originalname)); }
});
const upload = multer({ storage });

app.post('/upload-video', upload.single('videoFile'), (req, res) => {
    if (!req.file) return res.status(400).send("No file uploaded.");
    res.json({ fileName: req.file.filename, title: req.body.title });
});

app.listen(3000, () => console.log('Diamond Server running at http://localhost:3000'));