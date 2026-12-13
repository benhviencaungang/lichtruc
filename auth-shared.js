// ============================================================================
//  auth-shared.js — Đăng nhập dùng chung (Supabase Auth) cho MỌI trang.
//  Nạp NGAY SAU supabase-config.js:  <script src="auth-shared.js"></script>
//  KHÔNG nạp ở index.html (index.html đã có mã riêng).
// ============================================================================
const AUTH_EMAIL_DOMAIN = 'benhviencaungang.local';
function usernameToEmail(u){ return String(u).toLowerCase().trim() + '@' + AUTH_EMAIL_DOMAIN; }

// Lấy hồ sơ người đang đăng nhập -> object user (các trường NhanVien + Role/KhoaList) hoặc null.
// Đồng thời lưu cache vào localStorage.currentUser cho code cũ của trang dùng.
async function authGetCurrentUser(){
  const { data: { user } } = await _supabase.auth.getUser();
  if(!user) return null;
  const { data: prof } = await _supabase.from('profiles').select('*').eq('id', user.id).single();
  if(!prof) return null;
  const { data: khoa } = await _supabase.from('profile_khoa').select('ma_khoa').eq('profile_id', user.id);
  let nv = {};
  if(prof.ma_nv){
    const { data } = await _supabase.from('NhanVien').select('*').eq('MaNV', prof.ma_nv).maybeSingle();
    if(data) nv = data;
  }
  const u = Object.assign({}, nv, {
    id: prof.id, MaNV: prof.ma_nv, HoTen: prof.ho_ten || nv.HoTen, Role: prof.role,
    NgayNghi: prof.ngay_nghi, must_change: prof.must_change === true,
    KhoaList: (khoa||[]).map(k=>k.ma_khoa)
  });
  u.ActiveKhoa = u.KhoaList[0] || 'KHTH';
  try { localStorage.setItem('currentUser', JSON.stringify(u)); } catch(e){}
  return u;
}

// Đăng nhập -> {ok:true, user} hoặc {ok:false, msg}
function _fmtLock(ts){ try{ return new Date(ts).toLocaleString('vi-VN'); }catch(e){ return ''; } }
async function authLogin(username, password){
  const uname = String(username).toLowerCase().trim();
  // Kiểm tra khóa
  try {
    const { data: chk } = await _supabase.rpc('login_check', { p_username: uname });
    if(chk && chk.locked) return { ok:false, msg:'Tài khoản đang bị khóa đến ' + _fmtLock(chk.locked_until) + '. Liên hệ CNTT để mở khóa.' };
  } catch(e){}
  const { data, error } = await _supabase.auth.signInWithPassword({ email: usernameToEmail(username), password: password });
  if(error || !data || !data.user){
    let msg='Sai tài khoản hoặc mật khẩu!';
    try {
      const { data: f } = await _supabase.rpc('login_fail', { p_username: uname });
      if(f && f.locked) return { ok:false, msg:'Sai quá 5 lần. Tài khoản đã bị khóa 24 giờ. Liên hệ CNTT để mở khóa.' };
      if(f && typeof f.remaining==='number') msg += ' Còn '+f.remaining+' lần.';
    } catch(e){}
    return { ok:false, msg:msg };
  }
  const u = await authGetCurrentUser();
  if(!u){ await _supabase.auth.signOut(); return { ok:false, msg:'Tài khoản chưa được cấp quyền.' }; }
  if(u.NgayNghi){ await _supabase.auth.signOut(); return { ok:false, msg:'Tài khoản đã nghỉ việc!' }; }
  try { await _supabase.rpc('login_reset'); } catch(e){}
  return { ok:true, user:u };
}

// Bảo vệ trang: chưa đăng nhập -> chuyển về index.html. Trả về user nếu đã đăng nhập.
async function authGuard(){
  const { data: { session } } = await _supabase.auth.getSession();
  if(!session){ try{localStorage.removeItem('currentUser');}catch(e){} window.location.href='index.html'; return null; }
  const u = await authGetCurrentUser();
  if(!u){ await _supabase.auth.signOut(); window.location.href='index.html'; return null; }
  return u;
}

async function authLogout(){
  try{ await _supabase.auth.signOut(); }catch(e){}
  try{ localStorage.removeItem('currentUser'); }catch(e){}
  window.location.href='index.html';
}
