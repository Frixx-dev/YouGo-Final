const VERIFIED_ICON = "https://img.icons8.com/color/48/verified-badge.png";
let db = { users: [], videos: [] };
let currentUser = JSON.parse(localStorage.getItem('session')) || null;

// --- DATABASE SYNC ---
async function loadDB() {
    try {
        const res = await fetch('/api/db');
        db = await res.json();
        
        // Refresh currentUser stats from DB (Syncs Verification & PFP)
        if (currentUser) {
            const fresh = db.users.find(u => u.name.toLowerCase() === currentUser.name.toLowerCase());
            if (fresh) {
                currentUser = fresh;
                localStorage.setItem('session', JSON.stringify(currentUser));
                if(document.getElementById('authBtn')) document.getElementById('authBtn').innerText = currentUser.name;
            }
        }
        refreshFeed();
    } catch (e) { console.error("Database sync failed"); }
}

async function saveDB() {
    await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(db)
    });
}

// --- DELETE VIDEO ---
window.deleteVideo = async function(fileName) {
    if(confirm("Are you sure you want to delete this video?")) {
        db.videos = db.videos.filter(v => v.fileName !== fileName);
        await saveDB();
        location.reload(); 
    }
};

// --- PROFILE & BADGE FIX ---
window.showSection = (s) => {
    document.getElementById('feedSection').style.display = s === 'feed' ? 'block' : 'none';
    document.getElementById('profileSection').style.display = s === 'profile' ? 'block' : 'none';
    
    if(s === 'profile' && currentUser) {
        // FIX: Display Badge on Profile Header
        const badge = currentUser.verified ? `<img src="${VERIFIED_ICON}" width="22" style="vertical-align:middle; margin-left:10px;">` : '';
        document.getElementById('profNameDisplay').innerHTML = currentUser.name + badge;
        
        document.getElementById('profBio').innerText = currentUser.bio || "No bio yet.";
        document.getElementById('profPic').src = currentUser.pic || 'https://via.placeholder.com/100';

        // Render Profile Videos with Delete Button
        const pg = document.getElementById('profileGrid');
        pg.innerHTML = '';
        db.videos.filter(v => v.uploaderName === currentUser.name).reverse().forEach(v => {
            const div = document.createElement('div');
            div.className = 'video-card';
            div.innerHTML = `
                <video src="uploads/${v.fileName}#t=0.1" controls style="width:100%; border-radius:10px;"></video>
                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0;">
                    <h4 style="margin:0;">${v.title}</h4>
                    <button onclick="deleteVideo('${v.fileName}')" style="background:#ff4d4d; color:white; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">Delete</button>
                </div>`;
            pg.appendChild(div);
        });
    }
};

// --- HOME FEED (Home Page Fix) ---
function refreshFeed() {
    const g = document.getElementById('mainGrid');
    if (!g) return;
    g.innerHTML = '';

    // Show videos and shorts on the main feed
    const feedVideos = db.videos.filter(v => v.type === 'video' || v.type === 'short').reverse();

    feedVideos.forEach(v => {
        const uploader = db.users.find(u => u.name === v.uploaderName) || {};
        const card = document.createElement('div');
        card.className = 'video-card';
        const badge = uploader.verified ? `<img src="${VERIFIED_ICON}" width="14" style="vertical-align:middle; margin-left:5px;">` : '';

        card.innerHTML = `
            <video src="uploads/${v.fileName}#t=0.1" onclick="window.location.href='watch.html?v=${v.fileName}'" muted></video>
            <div style="display:flex; gap:12px; padding:12px;">
                <img src="${uploader.pic || 'https://via.placeholder.com/40'}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">
                <div>
                    <h3 style="margin:0; font-size:15px; color:white;">${v.title}</h3>
                    <p style="margin:4px 0 0; font-size:13px; color:gray;">${v.uploaderName}${badge}</p>
                </div>
            </div>`;
        g.appendChild(card);
    });
}

// --- ADMIN COMMANDS (Verify Fix) ---
window.runCommand = async function() {
    const input = document.getElementById('adminCmd');
    const val = input.value.trim();
    
    if (val.startsWith('/verify ')) {
        const name = val.replace('/verify ', '').trim();
        const user = db.users.find(u => u.name.toLowerCase() === name.toLowerCase());
        if (user) {
            user.verified = true;
            // Force current session update if you verify yourself
            if (currentUser && name.toLowerCase() === currentUser.name.toLowerCase()) {
                currentUser.verified = true;
                localStorage.setItem('session', JSON.stringify(currentUser));
            }
            await saveDB();
            alert(name + " is now Verified!");
            location.reload();
        }
    }
    input.value = '';
};

// --- PROFILE CUSTOMIZE ---
window.saveProfileChanges = async function() {
    const newPic = document.getElementById('editPic').value.trim();
    const newBio = document.getElementById('editBio').value;
    const userInDb = db.users.find(u => u.name === currentUser.name);

    if (userInDb) {
        if (newPic !== "") userInDb.pic = newPic;
        userInDb.bio = newBio;
        await saveDB();
        currentUser = userInDb;
        localStorage.setItem('session', JSON.stringify(currentUser));
        alert("Profile Updated!");
        location.reload();
    }
};

// --- UPLOAD ---
async function handleUpload(e) {
    if (e) e.preventDefault();
    const file = document.getElementById('vidFile').files[0];
    const title = document.getElementById('vidTitle').value;
    const type = document.getElementById('vidType').value;

    if (!file || !title) return alert("Please add a title and file.");

    const fd = new FormData();
    fd.append('videoFile', file);
    fd.append('title', title);

    const res = await fetch('/upload-video', { method: 'POST', body: fd });
    const data = await res.json();

    db.videos.push({
        title: data.title,
        fileName: data.fileName,
        uploaderName: currentUser.name,
        type: type,
        views: 0
    });

    await saveDB();
    location.reload();
}

// --- UI HELPERS ---
window.toggleModal = () => document.getElementById('uploadModal').style.display = 'flex';
window.toggleEditModal = () => {
    const m = document.getElementById('editModal');
    m.style.display = (m.style.display === 'flex') ? 'none' : 'flex';
};
window.closeModals = () => document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
window.toggleAdmin = () => {
    const p = document.getElementById('adminPanel');
    p.style.display = (p.style.display === 'block') ? 'none' : 'block';
};

// --- AUTH ---
window.openAuth = () => document.getElementById('authModal').style.display = 'flex';
window.handleAuth = async () => {
    const name = document.getElementById('authName').value;
    const pass = document.getElementById('authPass').value;
    let user = db.users.find(u => u.name.toLowerCase() === name.toLowerCase());
    if (!user) {
        user = { name, password: pass, verified: false, pic: "", bio: "", subscribers: 1000000 };
        db.users.push(user);
    } else if (user.password !== pass) { return alert("Wrong password"); }
    
    currentUser = user;
    localStorage.setItem('session', JSON.stringify(currentUser));
    await saveDB();
    location.reload();
};

window.logout = () => { localStorage.clear(); location.reload(); };

document.addEventListener('DOMContentLoaded', () => {
    loadDB();
    const upForm = document.getElementById('uploadForm');
    if (upForm) upForm.onsubmit = handleUpload;
});