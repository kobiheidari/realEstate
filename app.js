
/* ====== utility ====== */
function q(id){return document.getElementById(id);}
function uid(){return Date.now() + Math.floor(Math.random()*1000);}

/* ====== map ====== */
let map = L.map('map').setView([35.7,51.4], 12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '&copy; OpenStreetMap'
}).addTo(map);
let marker = null;
map.on('click', function(e){
  setMarker(e.latlng.lat, e.latlng.lng);
});

function setMarker(lat, lng){
  if(marker) marker.setLatLng([lat,lng]);
  else marker = L.marker([lat,lng]).addTo(map);
  q('lat').value = lat;
  q('lng').value = lng;
}

/* ====== geocode (Nominatim) ====== */
q('geocodeBtn').addEventListener('click', async () => {
  const addr = q('address').value.trim();
  if(!addr){ alert('آدرس را وارد کن'); return; }
  try{
    const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(addr));
    const data = await res.json();
    if(data && data.length){
      const item = data[0];
      setMarker(parseFloat(item.lat), parseFloat(item.lon));
      map.setView([item.lat, item.lon], 15);
    } else alert('موقعیت پیدا نشد.');
  }catch(e){
    alert('خطای شبکه یا محدودیت سرویس جستجو. لطفا دستی روی نقشه کلیک کنید.');
    console.error(e);
  }
});

q('clearMarker').addEventListener('click', ()=>{
  if(marker){ map.removeLayer(marker); marker=null; q('lat').value=''; q('lng').value=''; }
});

/* ====== images preview & file->base64 ====== */
let imagesArr = []; // array of image URLs or base64
q('imageFiles').addEventListener('change', async (ev)=>{
  const files = Array.from(ev.target.files || []);
  for(const f of files){
    const dataUrl = await fileToDataUrl(f);
    imagesArr.push(dataUrl);
  }
  renderPreview();
});
function fileToDataUrl(file){
  return new Promise((res,rej)=>{
    const r=new FileReader();
    r.onload = ()=> res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function renderPreview(){
  const preview = q('previewImages'); preview.innerHTML='';
  // from URLs input
  const urlText = q('imageUrls').value.trim();
  let urls = urlText ? urlText.split(',').map(s=>s.trim()).filter(Boolean) : [];
  const all = [...urls, ...imagesArr];
  all.forEach(u=>{
    const img = document.createElement('img');
    img.src = u;
    img.className = 'img-preview border';
    preview.appendChild(img);
  });
}

/* when typing URLs update preview */
q('imageUrls').addEventListener('input', renderPreview);

/* ====== local storage management ====== */
function loadLocal(){
  const raw = localStorage.getItem('properties');
  return raw ? JSON.parse(raw) : [];
}
function saveLocal(arr){
  localStorage.setItem('properties', JSON.stringify(arr));
}

/* ====== render table ====== */
function renderTable(){
  const arr = loadLocal();
  const container = q('propsTable');
  if(!arr.length){ container.innerHTML = '<div class="text-muted">لیست خالی است</div>'; return; }

  let html = '<div class="table-responsive"><table class="table table-sm table-hover align-middle"><thead><tr>'
    +'<th>عنوان</th><th>نوع</th><th>رهن</th><th>اجاره</th><th>خواب</th><th>آدرس</th><th>عملیات</th></tr></thead><tbody>';
  arr.forEach(p=>{
    html += `<tr>
      <td>${escapeHtml(p.title||'—')}</td>
      <td>${escapeHtml(p.type||'—')}</td>
      <td>${formatNum(p.deposit)}</td>
      <td>${formatNum(p.rent)}</td>
      <td>${p.bedrooms||0}</td>
      <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(p.address||'')}">${escapeHtml(p.address||'—')}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary" onclick="editItem(${p.id})">ویرایش</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteItem(${p.id})">حذف</button>
        <button class="btn btn-sm btn-outline-success" onclick="copyShare(${p.id})">Share</button>
      </td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  container.innerHTML = html;
}
function escapeHtml(s){ return String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }
function formatNum(n){ return n ? n.toLocaleString('fa-IR') : '—'; }

/* ====== add / edit / delete ====== */
q('saveBtn').addEventListener('click', ()=>{
  const idField = q('propId').value;
  const p = {
    id: idField ? parseInt(idField) : uid(),
    title: q('title').value,
    type: q('type').value,
    deposit: parseInt(q('deposit').value || 0),
    rent: parseInt(q('rent').value || 0),
    yearBuilt: parseInt(q('yearBuilt').value || 0),
    floor: q('floor').value,
    unitNumber: q('unitNumber').value,
    amenities: getAmenities(),
    heating: q('heating').value,
    cooling: q('cooling').value,
    bedrooms: parseInt(q('bedrooms').value || 0),
    bathroomType: q('bathroomType').value,
    address: q('address').value,
    lat: q('lat').value ? parseFloat(q('lat').value) : null,
    lng: q('lng').value ? parseFloat(q('lng').value) : null,
    images: collectImages(),
    description: q('description').value,
    createdAt: new Date().toISOString()
  };

  let arr = loadLocal();
  const idx = arr.findIndex(x=>x.id==p.id);
  if(idx>=0) arr[idx]=p; else arr.push(p);
  saveLocal(arr);
  renderTable();
  resetForm();
});

function getAmenities(){
  const keys = ['am-parking','am-elevator','am-storage','am-balcony'];
  return keys.filter(k => q(k).checked).map(k => q(k).value);
}
function collectImages(){
  const urlText = q('imageUrls').value.trim();
  let urls = urlText ? urlText.split(',').map(s=>s.trim()).filter(Boolean) : [];
  return [...urls, ...imagesArr];
}

function editItem(id){
  const arr = loadLocal();
  const p = arr.find(x=>x.id==id);
  if(!p) return alert('پیدا نشد');
  q('propId').value = p.id;
  q('title').value = p.title||'';
  q('type').value = p.type||'آپارتمان';
  q('deposit').value = p.deposit||'';
  q('rent').value = p.rent||'';
  q('yearBuilt').value = p.yearBuilt||'';
  q('floor').value = p.floor||'';
  q('unitNumber').value = p.unitNumber||'';
  q('heating').value = p.heating||'';
  q('cooling').value = p.cooling||'';
  q('bedrooms').value = p.bedrooms||0;
  q('bathroomType').value = p.bathroomType||'فرنگی';
  q('address').value = p.address||'';
  q('lat').value = p.lat||'';
  q('lng').value = p.lng||'';
  q('description').value = p.description||'';
  // amenities
  ['am-parking','am-elevator','am-storage','am-balcony'].forEach(k=>{
    q(k).checked = (p.amenities||[]).includes(q(k).value);
  });
  imagesArr = (p.images||[]).filter(u => u.startsWith('data:')); // keep only base64 in imagesArr
  q('imageUrls').value = (p.images||[]).filter(u=>!u.startsWith('data:')).join(', ');
  renderPreview();
  if(p.lat && p.lng) { setMarker(p.lat, p.lng); map.setView([p.lat,p.lng],15); }
  window.scrollTo({top:0, behavior:'smooth'});
}

function deleteItem(id){
  if(!confirm('آیا مطمئنی حذف شود؟')) return;
  let arr = loadLocal();
  arr = arr.filter(x=>x.id!=id);
  saveLocal(arr);
  renderTable();
}

function copyShare(id){
  const url = new URL(window.location.href);
  url.pathname = 'property.html';
  url.searchParams.set('id', id);
  const final = url.toString();
  navigator.clipboard?.writeText(final).then(()=> alert('لینک کپی شد: '+final), ()=>{ prompt('لینک: (کپی کنید)', final); });
}

/* ====== reset form ====== */
q('resetBtn').addEventListener('click', resetForm);
function resetForm(){
  q('propId').value=''; q('propertyForm').reset(); imagesArr=[]; q('imageUrls').value=''; q('previewImages').innerHTML=''; q('lat').value=''; q('lng').value='';
  if(marker){ map.removeLayer(marker); marker=null; }
}

/* ====== import/export/load ====== */
q('exportBtn').addEventListener('click', ()=>{
  const arr = loadLocal();
  const blob = new Blob([JSON.stringify(arr, null, 2)], {type:'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'data.json'; a.click();
  URL.revokeObjectURL(url);
});

q('importBtn').addEventListener('click', ()=> q('importFile').click());
q('importFile').addEventListener('change', (e)=>{
  const f = e.target.files[0];
  if(!f) return;
  const r = new FileReader();
  r.onload = ()=> {
    try{
      const data = JSON.parse(r.result);
      if(!Array.isArray(data)) throw 'not array';
      saveLocal(data);
      renderTable();
      alert('Import موفق');
    }catch(err){ alert('فایل معتبر نیست'); }
  };
  r.readAsText(f);
});

q('loadRemoteBtn').addEventListener('click', async ()=>{
  try{
    const res = await fetch('data.json?_=' + Date.now());
    if(!res.ok) throw 'no';
    const data = await res.json();
    if(!Array.isArray(data)) throw 'invalid';
    saveLocal(data);
    renderTable();
    alert('بارگذاری از data.json انجام شد و در لوکال ذخیره شد.');
  }catch(e){ alert('بارگذاری ناموفق. از وجود data.json در همان مسیر اطمینان حاصل کن.'); console.error(e); }
});

/* ====== helpers ====== */
function formatDateIso(iso){
  try{ return new Date(iso).toLocaleString('fa-IR'); }catch(e){ return iso; }
}

/* ====== init ====== */
document.addEventListener('DOMContentLoaded', ()=>{
  renderTable();
});
