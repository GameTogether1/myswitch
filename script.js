// ===== Supabase 配置 =====
const SUPABASE_URL = 'https://szeedpcuharbupkjrnob.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6ZWVkcGN1aGFyYnVwa2pybm9iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1NTY3MDAsImV4cCI6MjA4ODEzMjcwMH0.7Qhchq8-NJG_Yqpx40r2idwt9iN98Hg63cHWIZ8lMTY';
let supabaseClient;
try {
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  console.log('✅ Supabase 初始化成功');
} catch(e) {
  console.error('❌ Supabase 初始化失败:', e);
}
// ===== 全局状态 =====
let gameTypes = [];
let gamesData = [];
let currentFilter = 'all';
let currentSearch = '';
let currentPage = 1;
const gamesPerPage = 16;
let lastClickedCard = null;
let currentUser = null;
let currentUserProfile = null;

// ========== 夸克弹窗【挂载window，函数内部实时获取DOM，无全局DOM变量】 ==========
window.openQuarkQrModal = function(link) {
  const quarkQrcodeModal = document.getElementById('quarkQrcodeModal');
  const quarkQrcodeCanvas = document.getElementById('quark-qrcode-canvas');
  if(!quarkQrcodeModal){
    console.error("❌ 找不到 #quarkQrcodeModal");
    return;
  }
  quarkQrcodeModal.classList.remove('hidden');
  setTimeout(()=>{
    if(window.QRCode && quarkQrcodeCanvas){
      const ctx = quarkQrcodeCanvas.getContext('2d');
      ctx.clearRect(0,0,quarkQrcodeCanvas.width,quarkQrcodeCanvas.height);
      window.QRCode.toCanvas(quarkQrcodeCanvas, link, {width:220}, (err)=>{
        if(err) console.error("二维码绘制异常",err);
      })
    }
  },80);
};

// 事件委托关闭夸克二维码弹窗（Esc 统一在 setupEvents 中按层级处理）
document.addEventListener('click',function(e){
  const modal = document.getElementById('quarkQrcodeModal');
  if(!modal || modal.classList.contains('hidden')) return;
  if(e.target.id === "quark-modal-close-btn" || e.target.classList.contains('quark-modal-overlay')){
    modal.classList.add('hidden');
  }
});
// =========================================================================

// ===== DOM =====
const gamesGrid = document.getElementById('gamesGrid');
const tagsContainer = document.getElementById('tagsContainer');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const totalCount = document.getElementById('totalCount');
const emptyState = document.getElementById('emptyState');
const pagination = document.getElementById('pagination');
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const authOverlay = document.getElementById('authOverlay');
const forgotOverlay = document.getElementById('forgotOverlay');
const changePwdOverlay = document.getElementById('changePwdOverlay');
const memberOverlay = document.getElementById('memberOverlay');
const vipOverlay = document.getElementById('vipOverlay');
const orderOverlay = document.getElementById('orderOverlay');
// ===== 粒子 =====
const particleCanvas = document.getElementById('particleCanvas');
const ctx = particleCanvas.getContext('2d');
let particles = [];
let animId;
let mouseX = -1000, mouseY = -1000;
function resizeParticles() { particleCanvas.width = innerWidth; particleCanvas.height = innerHeight; }
class Particle {
  constructor() { this.reset(true); }
  reset(init) {
    this.x = init ? Math.random()*particleCanvas.width : mouseX;
    this.y = init ? Math.random()*particleCanvas.height : mouseY;
    this.vx = (Math.random()-0.5)*0.5; this.vy = (Math.random()-0.5)*0.5;
    this.size = Math.random()*2.5+0.8; this.opacity = Math.random()*0.35+0.1;
    this.color = Math.random()<0.5 ? '230,0,64' : '0,170,255';
  }
  update() {
    this.x+=this.vx; this.y+=this.vy;
    const dx=this.x-mouseX, dy=this.y-mouseY, dist=Math.sqrt(dx*dx+dy*dy);
    if(dist<180){ const f=(180-dist)/180; this.x+=dx/dist*f*2; this.y+=dy/dist*f*2; this.opacity=Math.min(0.6,this.opacity+f*0.02); }
    if(this.x<-10)this.x=particleCanvas.width+10; if(this.x>particleCanvas.width+10)this.x=-10;
    if(this.y<-10)this.y=particleCanvas.height+10; if(this.y>particleCanvas.height+10)this.y=-10;
    if(this.opacity>0.15)this.opacity-=0.0005;
  }
  draw(){ ctx.beginPath(); ctx.arc(this.x,this.y,this.size,0,Math.PI*2); ctx.fillStyle=`rgba(${this.color},${this.opacity})`; ctx.fill(); }
}
function initParticles(){ const c=Math.floor(particleCanvas.width*particleCanvas.height/15000); particles=Array.from({length:Math.min(c,150)},()=>new Particle()); }
function animateParticles(){ ctx.clearRect(0,0,particleCanvas.width,particleCanvas.height); particles.forEach(p=>{p.update();p.draw();}); animId=requestAnimationFrame(animateParticles); }
// ===== Toast 弹窗 =====
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.warn('Toast容器不存在:', msg);
    return;
  }
  const existingToasts = container.querySelectorAll('.toast');
  if (existingToasts.length > 5) {
    existingToasts[0].remove();
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('show'); }, 10);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300);
  }, 3000);
}
// ===== 抖动动画 =====
function shakeForm(formElement) {
  if (!formElement) return;
  formElement.style.animation = 'none';
  void formElement.offsetHeight;
  formElement.style.animation = 'shake 0.5s ease';
  setTimeout(() => { formElement.style.animation = ''; }, 600);
}
// ===== 弹窗控制 =====
function openAuth() {
  const savedEmail = localStorage.getItem('gt_last_email');
  const loginEmailEl = document.getElementById('loginEmail');
  if (savedEmail && loginEmailEl && !loginEmailEl.value) loginEmailEl.value = savedEmail;
  authOverlay.classList.add('active');
}
function closeAuth() { authOverlay.classList.remove('active'); }
function openForgot() { closeAuth(); forgotOverlay.classList.add('active'); }
function closeForgot() { forgotOverlay.classList.remove('active'); }
function openChangePwd() { changePwdOverlay.classList.add('active'); }
function closeChangePwd() { changePwdOverlay.classList.remove('active'); }
function openMemberModal() { memberOverlay.classList.add('active'); }
function closeMemberModal() { memberOverlay.classList.remove('active'); }
function openVIPModal() { closeMemberModal(); vipOverlay.classList.add('active'); }
function closeVIPModal() { vipOverlay.classList.remove('active'); }
function openOrderModal() { closeVIPModal(); orderOverlay.classList.add('active'); document.getElementById('orderNumber').value=''; updateOrderDots(); }
function closeOrderModal() { orderOverlay.classList.remove('active'); }
function switchToRegisterView() {
  document.getElementById('tabLogin').classList.remove('active');
  document.getElementById('tabRegister').classList.add('active');
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'flex';
  document.getElementById('loginForm').reset();
  document.querySelectorAll('.auth-input').forEach(el => el.classList.remove('error', 'success'));
}
function switchToLoginView() {
  document.getElementById('tabRegister').classList.remove('active');
  document.getElementById('tabLogin').classList.add('active');
  document.getElementById('registerForm').style.display = 'none';
  document.getElementById('loginForm').style.display = 'flex';
  document.getElementById('registerForm').reset();
  document.querySelectorAll('.auth-input').forEach(el => el.classList.remove('error', 'success'));
  document.getElementById('passwordStrength').style.display = 'none';
}
// ===== 工具函数 =====
function isValidEmail(email) {
  const re = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
  return re.test(email);
}
function isStrongPassword(password) {
  return /[a-zA-Z]/.test(password) && /\d/.test(password) && password.length >= 6;
}
function getPasswordStrength(password) {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  return score;
}
function getTodayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function getTodayCompactDateStr() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
}
// ===== 密码强度指示器 =====
function setupPasswordStrength(inputId, indicatorId, strengthId) {
  const input = document.getElementById(inputId);
  const container = document.getElementById(indicatorId);
  const indicator = document.getElementById(strengthId);
  if (!input || !container || !indicator) return;
  input.addEventListener('input', function() {
    const val = this.value;
    if (!val) { container.style.display = 'none'; return; }
    container.style.display = 'block';
    const strength = getPasswordStrength(val);
    if (strength <= 1) { indicator.textContent = '弱 (建议包含字母和数字)'; indicator.style.color = '#ef4444'; }
    else if (strength <= 3) { indicator.textContent = '中'; indicator.style.color = '#f59e0b'; }
    else { indicator.textContent = '强 ✓'; indicator.style.color = '#22c55e'; }
  });
}
// ===== 非会员每日下载限制检查（Supabase 云端记录，与 mygame 统一） =====
async function checkDownloadAccess(gameId) {
  if (!currentUser) {
    showToast('⚠️ 请先登录后再下载', 'warning');
    openAuth();
    return false;
  }
  if (currentUserProfile?.is_member) return true;
  if (!supabaseClient) {
    showToast('❌ 系统离线，请稍后再试', 'error');
    return false;
  }

  const today = getTodayDateStr();
  const gameKey = String(gameId);

  try {
    const { data, error } = await supabaseClient
      .from('GameTogether')
      .select('daily_download_count, daily_download_date, daily_download_game_id')
      .eq('id', currentUser.id)
      .single();

    if (error || !data) {
      showToast('❌ 查询下载额度失败，请稍后重试', 'error');
      return false;
    }

    let count = data.daily_download_count || 0;
    const date = data.daily_download_date;
    let allowedGameId = data.daily_download_game_id;

    // 跨天自动重置
    if (date !== today) {
      count = 0;
      allowedGameId = null;
      await supabaseClient
        .from('GameTogether')
        .update({
          daily_download_count: 0,
          daily_download_date: today,
          daily_download_game_id: null
        })
        .eq('id', currentUser.id);
    }

    // 当日已获取的同一款游戏不限次数
    if (allowedGameId && String(allowedGameId) === gameKey) {
      return true;
    }

    // 已达每日上限
    if (count >= 1) {
      openMemberModal();
      return false;
    }

    // 首次获取：云端记录次数与游戏 ID
    const { error: updateError } = await supabaseClient
      .from('GameTogether')
      .update({
        daily_download_count: count + 1,
        daily_download_date: today,
        daily_download_game_id: gameKey
      })
      .eq('id', currentUser.id);

    if (updateError) throw updateError;
    return true;
  } catch (err) {
    console.error('下载额度校验失败:', err);
    showToast('❌ 网络异常，请稍后重试', 'error');
    return false;
  }
}
// ===== 认证 =====
async function checkAuthStatus() {
  if (!supabaseClient) {
    currentUser = null;
    currentUserProfile = null;
    updateAuthUI();
    return;
  }
  try {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error) { throw error; }
    if (!session) { currentUser = null; currentUserProfile = null; updateAuthUI(); return; }
    currentUser = session.user;
    await fetchUserProfile();
    updateAuthUI();
  } catch(err) {
    console.error('Auth check error:', err);
    currentUser = null;
    currentUserProfile = null;
    updateAuthUI();
  }
}
async function fetchUserProfile() {
  if (!currentUser || !supabaseClient) return;
  try {
    const { data, error } = await supabaseClient.from('GameTogether').select('*').eq('id', currentUser.id).single();
    if (!error && data) currentUserProfile = data;
    else currentUserProfile = { is_member: false };
  } catch(e) { currentUserProfile = { is_member: false }; }
}
async function handleLogin(e) {
  e.preventDefault();
  const form = e.target;
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  if (!email) { showToast('❌ 请输入电子邮箱', 'error'); shakeForm(form); return; }
  if (!password) { showToast('❌ 请输入密码', 'error'); shakeForm(form); return; }
  if (!isValidEmail(email)) { showToast('❌ 请输入有效的邮箱地址（如 user@example.com）', 'error'); shakeForm(form); return; }
  if (!supabaseClient) { showToast('❌ 系统离线，请稍后再试', 'error'); return; }
  const submitBtn = document.getElementById('loginSubmit');
  const origText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = '登录中...';
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      const errorMsg = error.message;
      console.log('登录错误:', errorMsg);
      if (errorMsg.includes('Invalid login credentials')) showToast('❌ 邮箱或密码错误，请重新输入', 'error');
      else if (errorMsg.includes('Email not confirmed')) showToast('⚠️ 请先验证您的邮箱，查收验证邮件', 'warning');
      else if (errorMsg.includes('Too many requests')) showToast('⚠️ 请求过于频繁，请稍后再试', 'warning');
      else if (errorMsg.includes('Invalid email')) showToast('❌ 邮箱格式不正确，请输入有效的邮箱地址', 'error');
      else if (errorMsg.includes('not found')) showToast('❌ 该邮箱未注册，请先注册', 'error');
      else showToast('❌ 登录失败：' + errorMsg, 'error');
      shakeForm(form);
      return;
    }
    localStorage.setItem('gt_last_email', data.user?.email || email);
    currentUser = data.user;
    await fetchUserProfile();
    updateAuthUI();
    closeAuth();
    document.getElementById('loginForm').reset();
    showToast('🎉 登录成功！欢迎回来', 'success');
  } catch(err) {
    console.error('登录异常:', err);
    showToast('❌ 网络异常，请检查连接后重试', 'error');
    shakeForm(form);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
}
async function handleRegister(e) {
  e.preventDefault();
  const form = e.target;
  const email = document.getElementById('registerEmail').value.trim().toLowerCase();
  const password = document.getElementById('registerPassword').value;
  const confirm = document.getElementById('registerConfirm').value;
  if (!email) { showToast('❌ 请输入电子邮箱', 'error'); shakeForm(form); return; }
  if (!isValidEmail(email)) { showToast('❌ 请输入有效的邮箱地址（如 user@example.com）', 'error'); shakeForm(form); return; }
  if (!password) { showToast('❌ 请设置密码', 'error'); shakeForm(form); return; }
  if (password.length < 6) { showToast('❌ 密码至少需要 6 个字符', 'error'); shakeForm(form); return; }
  if (password.length > 72) { showToast('❌ 密码不能超过 72 个字符', 'error'); shakeForm(form); return; }
  if (!isStrongPassword(password)) { showToast('⚠️ 密码需包含字母和数字，至少6位', 'warning'); shakeForm(form); return; }
  if (password !== confirm) { showToast('❌ 两次输入的密码不一致', 'error'); shakeForm(form); return; }
  if (!supabaseClient) { showToast('❌ 系统离线，请稍后再试', 'error'); return; }
  const submitBtn = document.getElementById('registerSubmit');
  const origText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = '注册中...';
  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (error) {
      const errorMsg = error.message;
      console.log('注册错误:', errorMsg);
      if (errorMsg.includes('already registered')) { showToast('⚠️ 该邮箱已被注册，请直接登录', 'warning'); switchToLoginView(); }
      else if (errorMsg.includes('Password should be at least')) showToast('❌ 密码至少需要 6 个字符', 'error');
      else if (errorMsg.includes('Invalid email')) showToast('❌ 邮箱格式不正确，请输入有效的邮箱地址', 'error');
      else if (errorMsg.includes('rate limit')) showToast('⚠️ 操作过于频繁，请稍后再试', 'warning');
      else if (errorMsg.includes('email')) showToast('❌ 请输入有效的邮箱地址', 'error');
      else showToast('❌ 注册失败：' + errorMsg, 'error');
      shakeForm(form);
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      showToast('⚠️ 该邮箱已被注册，请直接登录', 'warning');
      switchToLoginView();
      return;
    }
    if (data.user && data.user.confirmed_at === null) {
      showToast('📧 验证邮件已发送，请查收邮箱完成验证', 'success');
    } else {
      showToast('🎉 注册成功！请登录', 'success');
    }
    document.getElementById('registerForm').reset();
    document.getElementById('registerConfirm').value = '';
    document.getElementById('passwordStrength').style.display = 'none';
    switchToLoginView();
  } catch(err) {
    console.error('注册异常:', err);
    showToast('❌ 网络异常，请检查连接后重试', 'error');
    shakeForm(form);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
}
async function handleChangePassword(e) {
  e.preventDefault();
  const form = e.target;
  const newPwd = document.getElementById('newPassword').value;
  const confirmPwd = document.getElementById('confirmNewPassword').value;
  if (!newPwd) { showToast('❌ 请设置新密码', 'error'); shakeForm(form); return; }
  if (newPwd.length < 6) { showToast('❌ 密码至少需要 6 个字符', 'error'); shakeForm(form); return; }
  if (!isStrongPassword(newPwd)) { showToast('⚠️ 密码需包含字母和数字，至少6位', 'warning'); shakeForm(form); return; }
  if (newPwd !== confirmPwd) { showToast('❌ 两次输入的密码不一致', 'error'); shakeForm(form); return; }
  if (!supabaseClient) { showToast('❌ 系统离线，请稍后再试', 'error'); return; }
  const submitBtn = document.getElementById('changePwdSubmit');
  const origText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = '修改中...';
  try {
    const { error } = await supabaseClient.auth.updateUser({ password: newPwd });
    if (error) {
      const errorMsg = error.message;
      console.log('修改密码错误:', errorMsg);
      if (errorMsg.includes('same as the old password')) showToast('⚠️ 新密码不能与旧密码相同', 'warning');
      else if (errorMsg.includes('Password should be at least')) showToast('❌ 密码至少需要 6 个字符', 'error');
      else showToast('❌ 修改失败：' + errorMsg, 'error');
      shakeForm(form);
      return;
    }
    if (window.location.hash && (window.location.hash.includes('type=recovery') || window.location.hash.includes('access_token'))) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    showToast('✅ 密码修改成功', 'success');
    closeChangePwd();
    document.getElementById('changePwdForm').reset();
    document.getElementById('changePwdStrength').style.display = 'none';
  } catch(err) {
    console.error('修改密码异常:', err);
    showToast('❌ 网络异常，请稍后再试', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = origText;
  }
}
async function handleLogout() {
  if (supabaseClient) await supabaseClient.auth.signOut();
  currentUser = null;
  currentUserProfile = null;
  updateAuthUI();
  showToast('👋 已退出登录', 'info');
}
function updateOrderDots() {
  const input = document.getElementById('orderNumber');
  const len = input.value.length;
  document.getElementById('orderLen').textContent = `${len}/32`;
  const dots = document.querySelectorAll('.order-dot');
  dots.forEach((dot, idx) => {
    if (idx < len) dot.classList.add('filled');
    else dot.classList.remove('filled');
  });
  document.getElementById('submitOrder').disabled = len !== 32;
}
async function submitOrder() {
  const orderInput = document.getElementById('orderNumber');
  const submitBtn = document.getElementById('submitOrder');
  const orderNo = orderInput.value.trim();

  if (!/^\d{32}$/.test(orderNo)) {
    showToast('❌ 订单号必须是32位数字', 'error');
    shakeForm(orderOverlay.querySelector('.order-modal'));
    return;
  }
  if (orderNo.substring(10, 18) !== getTodayCompactDateStr()) {
    showToast('❌ 订单号无效，请核对当日微信支付订单号', 'error');
    shakeForm(orderOverlay.querySelector('.order-modal'));
    return;
  }
  if (!supabaseClient || !currentUser) {
    showToast('❌ 系统错误，请重新登录后再试', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '验证中...';
  const withTimeout = (promise, ms = 15000) => Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('请求超时，请检查网络后重试')), ms))
  ]);

  try {
    // 1. 检查订单号是否已被使用
    const { data: existingOrder, error: checkError } = await withTimeout(
      supabaseClient
        .from('GameTogether')
        .select('id, order_id')
        .eq('order_id', orderNo)
        .maybeSingle()
    );

    if (checkError) throw checkError;
    if (existingOrder) {
      showToast('❌ 该订单号已被使用', 'error');
      shakeForm(orderOverlay.querySelector('.order-modal'));
      submitBtn.disabled = false;
      submitBtn.textContent = '提交';
      return;
    }

    // 2. 更新会员状态
    const { error } = await withTimeout(
      supabaseClient
        .from('GameTogether')
        .update({ is_member: true, order_id: orderNo })
        .eq('id', currentUser.id)
    );

    if (error) throw error;
    if (!currentUserProfile) currentUserProfile = { is_member: true };
    else currentUserProfile.is_member = true;
    showToast('🎉 会员开通成功！', 'success');
    closeOrderModal();
    updateAuthUI();
  } catch (e) {
    showToast('❌ 验证失败: ' + e.message, 'error');
    submitBtn.disabled = false;
  } finally {
    submitBtn.textContent = '提交';
  }
}
function updateAuthUI() {
  const section = document.getElementById('auth-section');
  if (currentUser) {
    const email = currentUser.email;
    const name = email.split('@')[0];
    const isMember = currentUserProfile?.is_member;
    section.innerHTML = `
      <div class="user-menu">
        <span class="user-name">${name}</span>
        <div class="user-avatar">${name.charAt(0).toUpperCase()}</div>
        ${isMember ? '<span class="user-crown">👑</span>' : ''}
        <div class="user-dropdown">
          <button id="changePwdBtn"><span>🔑</span> 修改密码</button>
          ${!isMember ? '<button id="vipOpenBtn"><span>👑</span> 开通会员</button>' : ''}
          <div class="dropdown-divider"></div>
          <button id="logoutBtn" class="logout-btn"><span>🚪</span> 退出登录</button>
        </div>
      </div>
    `;
    document.getElementById('changePwdBtn').addEventListener('click', openChangePwd);
    if(!isMember) document.getElementById('vipOpenBtn').addEventListener('click', openVIPModal);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  } else {
    section.innerHTML = `<button id="login-btn" class="nav-login-btn">登录</button>`;
    document.getElementById('login-btn').addEventListener('click', openAuth);
  }
}
function renderTags() {
  tagsContainer.innerHTML = gameTypes.map(type => `
    <div class="tag ${type.id==='all'?'active':''}" data-type="${type.id}">${type.label}</div>
  `).join('');
}
function getFilteredGames() {
  let filtered = [];
  if(Array.isArray(gamesData)){
    for(const g of gamesData){
      try{
        if(!g || !g.id) continue;
        filtered.push(g);
      }catch(e){
        console.warn('跳过异常游戏条目',e);
      }
    }
  }
  if(currentFilter!=='all') filtered = filtered.filter(g=>g.type===currentFilter);
  if(currentSearch.trim()){
    const s = currentSearch.toLowerCase();
    filtered = filtered.filter(g=>{
      const n1 = (g.name||'').toLowerCase();
      const n2 = (g.nameEn||'').toLowerCase();
      return n1.includes(s)||n2.includes(s);
    });
  }
  return filtered;
}
function renderPage() {
  const filtered = getFilteredGames();
  const totalPages = Math.ceil(filtered.length / gamesPerPage);
  if(currentPage > totalPages) currentPage = Math.max(1, totalPages);
  const start = (currentPage - 1) * gamesPerPage;
  const pageGames = [...filtered].reverse().slice(start, start + gamesPerPage);
  totalCount.textContent = `共 ${filtered.length} 款`;
  if(pageGames.length === 0) {
    gamesGrid.innerHTML = '';
    emptyState.style.display = 'block';
  } else {
    emptyState.style.display = 'none';
    gamesGrid.innerHTML = pageGames.map((game, i) => `
      <div class="game-card" data-id="${game.id}" style="animation-delay:${i*0.03}s">
        <div class="card-cover-wrap">
          <img class="card-cover" src="${game.cover||''}" alt="${(game.name||'')}" loading="lazy">
          <div class="card-banner">${game.typeLabel||''}</div>
        </div>
        <div class="card-info">
          <div class="card-name">${game.name||''}</div>
          <div class="card-name-en">${game.nameEn||''}</div>
        </div>
      </div>
    `).join('');
    document.querySelectorAll('.game-card').forEach(card => {
      card.addEventListener('click', async () => {
        try {
          const gid = parseInt(card.dataset.id);
          const game = gamesData.find(g => g && g.id === gid);
          if (game) {
            const allowed = await checkDownloadAccess(game.id);
            if (allowed) {
              openModal(game, card);
            }
          }
        } catch (e) {
          console.error('卡片点击异常', e);
        }
      });
    });
  }
  renderPagination(totalPages);
}
function renderPagination(totalPages) {
  if(totalPages <= 1) { pagination.innerHTML = ''; return; }
  let html = `<button class="page-btn" data-page="prev" ${currentPage===1?'disabled':''}>◀</button>`;
  const maxShow = 5;
  let startP = Math.max(1, currentPage - Math.floor(maxShow/2));
  let endP = Math.min(totalPages, startP + maxShow - 1);
  if(endP - startP < maxShow - 1) startP = Math.max(1, endP - maxShow + 1);
  if(startP > 1) { html += `<button class="page-btn" data-page="1">1</button>`; if(startP>2) html += `<span class="page-ellipsis">…</span>`; }
  for(let i=startP; i<=endP; i++) html += `<button class="page-btn ${i===currentPage?'active':''}" data-page="${i}">${i}</button>`;
  if(endP < totalPages) { if(endP<totalPages-1) html += `<span class="page-ellipsis">…</span>`; html += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`; }
  html += `<button class="page-btn" data-page="next" ${currentPage===totalPages?'disabled':''}>▶</button>`;
  pagination.innerHTML = html;
  pagination.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = btn.dataset.page;
      if(page==='prev') currentPage = Math.max(1, currentPage-1);
      else if(page==='next') currentPage = Math.min(totalPages, currentPage+1);
      else currentPage = parseInt(page);
      renderPage();
      window.scrollTo({ top: 400, behavior: 'smooth' });
    });
  });
}
function getCardOrigin(card) {
  const rect = card.getBoundingClientRect();
  return { x: rect.left+rect.width/2-innerWidth/2, y: rect.top+rect.height/2-innerHeight/2 };
}

// ========== openModal 动态生成夸克按钮，调用 window.openQuarkQrModal ==========
function openModal(game, card) {
  lastClickedCard = card;
  document.getElementById('modalCover').src = game.cover || '';
  document.getElementById('modalTitle').textContent = game.name || '';
  document.getElementById('modalTitleEn').textContent = game.nameEn || '';
  document.getElementById('modalTypeBadge').textContent = game.typeLabel || '';
  document.getElementById('modalDesc').textContent = game.description || '';
  const row = document.getElementById('modalScreenshots');
  const shotList = Array.isArray(game.screenshots) ? game.screenshots : [];
  row.innerHTML = shotList.map((src,i)=>`
    <div class="screenshot-thumb" data-src="${src}" data-index="${i}" data-game-id="${game.id}">
      <img src="${src}" alt="截图${i+1}" loading="lazy">
    </div>
  `).join('');
  row.scrollLeft = 0;
  const modalActionsWrap = document.querySelector('.modal-actions');
  modalActionsWrap.innerHTML = '';
  const hasQuark = !!(game.quarkLink && game.quarkLink.trim());
  const hasThunder = !!(game.thunderLink && game.thunderLink.trim());
  if (hasThunder) {
    const btnThunder = document.createElement('a');
    btnThunder.className = 'btn btn-primary';
    btnThunder.target = '_blank';
    btnThunder.href = game.thunderLink.trim();
    btnThunder.innerHTML = `<span>☁️</span><span>迅雷网盘下载</span>`;
    modalActionsWrap.appendChild(btnThunder);
  }
  if (hasQuark) {
    const btnQuark = document.createElement('button');
    btnQuark.className = 'btn btn-primary';
    btnQuark.innerHTML = `<span>☁️</span><span>夸克网盘下载</span>`;
    btnQuark.addEventListener('click', (evt) => {
      evt.stopPropagation();
      window.openQuarkQrModal(game.quarkLink.trim());
    });
    modalActionsWrap.appendChild(btnQuark);
  }
  if (!hasQuark && !hasThunder) {
    const tipSpan = document.createElement('span');
    tipSpan.className = 'btn btn-primary';
    tipSpan.style.pointerEvents = 'none';
    tipSpan.innerHTML = `<span>⚠️</span><span>暂无下载链接</span>`;
    modalActionsWrap.appendChild(tipSpan);
  }
  modalOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  const origin = getCardOrigin(card);
  const keyframes = [
    { transform: `translate(${origin.x}px,${origin.y}px) scale(0.2)`, opacity:0, borderRadius:'30px' },
    { transform: `translate(${origin.x*0.08}px,${origin.y*0.08}px) scale(1.04)`, opacity:0.9, borderRadius:'14px', offset:0.45 },
    { transform: 'translate(0,0) scale(0.98)', opacity:1, borderRadius:'14px', offset:0.72 },
    { transform: 'translate(0,0) scale(1)', opacity:1, borderRadius:'14px' }
  ];
  modalContent.animate(keyframes, { duration:600, easing:'cubic-bezier(0.22,0.61,0.36,1)', fill:'forwards' });
}

function closeModal() {
  let origin = { x:0, y:0 };
  if(lastClickedCard) origin = getCardOrigin(lastClickedCard);
  const keyframes = [
    { transform:'translate(0,0) scale(1)', opacity:1, borderRadius:'14px' },
    { transform:`translate(${origin.x*0.1}px,${origin.y*0.1}px) scale(1.03)`, opacity:0.7, borderRadius:'16px', offset:0.2 },
    { transform:`translate(${origin.x}px,${origin.y}px) scale(0.15)`, opacity:0, borderRadius:'30px' }
  ];
  const anim = modalContent.animate(keyframes, { duration:450, easing:'cubic-bezier(0.55,0.06,0.68,0.19)', fill:'forwards' });
  anim.onfinish = () => { modalOverlay.classList.remove('active'); document.body.style.overflow=''; };
}
function setupInputValidation() {
  document.querySelectorAll('.auth-input').forEach(input => {
    input.addEventListener('input', function() { this.classList.remove('error', 'success'); });
    input.addEventListener('blur', function() {
      const val = this.value.trim();
      if ((this.id === 'loginEmail' || this.id === 'registerEmail') && val) {
        if (!isValidEmail(val)) { showToast('⚠️ 请输入有效的邮箱地址', 'warning'); this.classList.add('error'); }
        else { this.classList.add('success'); }
      }
      if (this.id === 'registerConfirm') {
        const pwd = document.getElementById('registerPassword').value;
        if (this.value && this.value !== pwd) { showToast('❌ 两次密码不一致', 'error'); this.classList.add('error'); }
        else if (this.value && this.value === pwd) { this.classList.add('success'); }
      }
      if (this.id === 'confirmNewPassword') {
        const pwd = document.getElementById('newPassword').value;
        if (this.value && this.value !== pwd) { showToast('❌ 两次密码不一致', 'error'); this.classList.add('error'); }
        else if (this.value && this.value === pwd) { this.classList.add('success'); }
      }
    });
  });
}
function setupEvents() {
  tagsContainer.addEventListener('click', e => {
    const tag = e.target.closest('.tag'); if(!tag) return;
    document.querySelectorAll('.tag').forEach(t=>t.classList.remove('active'));
    tag.classList.add('active'); currentFilter = tag.dataset.type; currentPage = 1; renderPage();
  });
  searchBtn.addEventListener('click', ()=>{ currentSearch=searchInput.value; currentPage=1; renderPage(); });
  searchInput.addEventListener('keypress', e=>{ if(e.key==='Enter'){ currentSearch=searchInput.value; currentPage=1; renderPage(); } });
  document.getElementById('modalClose').addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', e=>{ if(e.target===modalOverlay) closeModal(); });
  // 统一按弹窗层级处理 Esc 关闭（避免同时关掉底层详情弹窗）
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.querySelector('.img-zoom-overlay')) return; // 截图放大层由其自身监听处理
    const quarkModal = document.getElementById('quarkQrcodeModal');
    if (quarkModal && !quarkModal.classList.contains('hidden')) { quarkModal.classList.add('hidden'); return; }
    if (orderOverlay.classList.contains('active')) { closeOrderModal(); return; }
    if (vipOverlay.classList.contains('active')) { closeVIPModal(); return; }
    if (memberOverlay.classList.contains('active')) { closeMemberModal(); return; }
    if (changePwdOverlay.classList.contains('active')) { closeChangePwd(); return; }
    if (forgotOverlay.classList.contains('active')) { closeForgot(); return; }
    if (authOverlay.classList.contains('active')) { closeAuth(); return; }
    if (modalOverlay.classList.contains('active')) { closeModal(); }
  });
  document.getElementById('sliderPrev').addEventListener('click', ()=>{ document.getElementById('modalScreenshots').scrollBy({left:-185,behavior:'smooth'}); });
  document.getElementById('sliderNext').addEventListener('click', ()=>{ document.getElementById('modalScreenshots').scrollBy({left:185,behavior:'smooth'}); });
  document.addEventListener('click', e => {
    const thumb = e.target.closest('.screenshot-thumb'); if(!thumb) return;
    const gameId = parseInt(thumb.dataset.gameId), idx = parseInt(thumb.dataset.index);
    const game = gamesData.find(g=>g && g.id===gameId); if(!game) return;
    const screenshots = Array.isArray(game.screenshots) ? game.screenshots : [];
    let zoomIdx = idx;
    const overlay = document.createElement('div'); overlay.className='img-zoom-overlay';
    const closeBtn = document.createElement('button'); closeBtn.className='zoom-close-btn'; closeBtn.innerHTML='✕';
    closeBtn.addEventListener('click', ev=>{ ev.stopPropagation(); closeZoom(); });
    const wrapper = document.createElement('div'); wrapper.className='img-zoom-wrapper';
    const prevBtn = document.createElement('button'); prevBtn.className='zoom-nav-btn'; prevBtn.textContent='◀';
    prevBtn.addEventListener('click', ev=>{ ev.stopPropagation(); zoomIdx=(zoomIdx-1+screenshots.length)%screenshots.length; img.src=screenshots[zoomIdx]; });
    const img = document.createElement('img'); img.src=screenshots[idx];
    const nextBtn = document.createElement('button'); nextBtn.className='zoom-nav-btn'; nextBtn.textContent='▶';
    nextBtn.addEventListener('click', ev=>{ ev.stopPropagation(); zoomIdx=(zoomIdx+1)%screenshots.length; img.src=screenshots[zoomIdx]; });
    wrapper.appendChild(prevBtn); wrapper.appendChild(img); wrapper.appendChild(nextBtn);
    overlay.appendChild(closeBtn); overlay.appendChild(wrapper);
    document.body.appendChild(overlay); document.body.style.overflow='hidden';
    function handleKey(e){
      if(e.key==='ArrowLeft'){ zoomIdx=(zoomIdx-1+screenshots.length)%screenshots.length; img.src=screenshots[zoomIdx]; }
      else if(e.key==='ArrowRight'){ zoomIdx=(zoomIdx+1)%screenshots.length; img.src=screenshots[zoomIdx]; }
      else if(e.key==='Escape'){ closeZoom(); }
    }
    document.addEventListener('keydown', handleKey);
    function closeZoom(){
      document.removeEventListener('keydown', handleKey);
      overlay.style.opacity='0';
      setTimeout(()=>{
        if(overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if(!modalOverlay.classList.contains('active')) document.body.style.overflow='';
      },200);
    }
    overlay.addEventListener('click', ev=>{ if(ev.target===overlay) closeZoom(); });
  });
  document.getElementById('authClose').addEventListener('click', closeAuth);
  authOverlay.addEventListener('click', e=>{ if(e.target===authOverlay) closeAuth(); });
  document.getElementById('tabLogin').addEventListener('click', switchToLoginView);
  document.getElementById('tabRegister').addEventListener('click', switchToRegisterView);
  document.getElementById('switchToRegister').addEventListener('click', switchToRegisterView);
  document.getElementById('switchToLogin').addEventListener('click', switchToLoginView);
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  document.getElementById('forgotPasswordLink').addEventListener('click', e => {
    e.preventDefault();
    if (currentUser) { closeAuth(); openChangePwd(); showToast('ℹ️ 请直接修改密码', 'info'); return; }
    openForgot();
  });
  let forgotTargetEmail = '';
  let forgotResendTimer = null;
  const forgotStep1 = document.getElementById('forgotStep1Form');
  const forgotStep2 = document.getElementById('forgotStep2Form');
  const forgotResendBtn = document.getElementById('forgotResendBtn');

  const startForgotCooldown = () => {
    if (!forgotResendBtn) return;
    let sec = 60;
    clearInterval(forgotResendTimer);
    forgotResendBtn.disabled = true;
    forgotResendBtn.style.opacity = '0.5';
    forgotResendBtn.textContent = `${sec}s 后重发`;
    forgotResendTimer = setInterval(() => {
      sec--;
      if (sec <= 0) {
        clearInterval(forgotResendTimer);
        forgotResendBtn.disabled = false;
        forgotResendBtn.style.opacity = '1';
        forgotResendBtn.textContent = '重新发送';
      } else {
        forgotResendBtn.textContent = `${sec}s 后重发`;
      }
    }, 1000);
  };

  const sendForgotOtp = async (email, btn, origText) => {
    if (!supabaseClient) { showToast('❌ 系统离线，请稍后再试', 'error'); return false; }
    btn.disabled = true;
    btn.textContent = '发送中...';
    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname
      });
      if (error) {
        let msg = error.message;
        if (msg.includes('rate limit') || msg.includes('seconds')) msg = '发送过于频繁，请稍后再试';
        else if (msg.includes('Invalid email')) msg = '邮箱格式不正确';
        showToast('❌ ' + msg, 'error');
        return false;
      }
      showToast('✅ 验证码已发送，请查收邮箱（注意垃圾箱）', 'success');
      return true;
    } catch {
      showToast('❌ 发送失败，请稍后重试', 'error');
      return false;
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  };

  const resetForgotView = () => {
    clearInterval(forgotResendTimer);
    if (forgotStep1) { forgotStep1.style.display = 'flex'; forgotStep1.reset(); }
    if (forgotStep2) { forgotStep2.style.display = 'none'; forgotStep2.reset(); }
  };

  document.getElementById('forgotClose').addEventListener('click', () => { resetForgotView(); closeForgot(); });
  forgotStep1?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim().toLowerCase();
    if (!email || !isValidEmail(email)) { showToast('❌ 请输入有效的注册邮箱', 'error'); return; }
    const ok = await sendForgotOtp(email, document.getElementById('forgotSendBtn'), '发送验证码');
    if (ok) {
      forgotTargetEmail = email;
      document.getElementById('forgotEmailDisplay').textContent = email;
      forgotStep1.style.display = 'none';
      forgotStep2.style.display = 'flex';
      startForgotCooldown();
      document.getElementById('forgotCode')?.focus();
    }
  });
  forgotResendBtn?.addEventListener('click', async () => {
    if (!forgotTargetEmail || forgotResendBtn.disabled) return;
    const ok = await sendForgotOtp(forgotTargetEmail, forgotResendBtn, '重新发送');
    if (ok) startForgotCooldown();
  });
  document.getElementById('forgotBackBtn')?.addEventListener('click', () => {
    clearInterval(forgotResendTimer);
    if (forgotStep2) forgotStep2.style.display = 'none';
    if (forgotStep1) forgotStep1.style.display = 'flex';
  });
  forgotStep2?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient) { showToast('❌ 系统离线，请稍后再试', 'error'); return; }
    const token = document.getElementById('forgotCode').value.trim();
    const newPwd = document.getElementById('forgotNewPwd').value;
    const confirmPwd = document.getElementById('forgotConfirmPwd').value;
    if (!token) { showToast('❌ 请输入邮件中的验证码', 'error'); return; }
    if (newPwd.length < 6) { showToast('❌ 新密码至少需要 6 位', 'error'); return; }
    if (newPwd !== confirmPwd) { showToast('❌ 两次输入的密码不一致', 'error'); return; }

    const btn = document.getElementById('forgotVerifyBtn');
    btn.disabled = true;
    btn.textContent = '验证中...';
    try {
      const { data, error: verifyErr } = await supabaseClient.auth.verifyOtp({
        email: forgotTargetEmail,
        token,
        type: 'recovery'
      });
      if (verifyErr) {
        let msg = verifyErr.message;
        if (msg.includes('expired') || msg.includes('invalid') || msg.includes('Token')) msg = '验证码无效或已过期，请核对或重新发送';
        showToast('❌ ' + msg, 'error');
        return;
      }
      const { error: updateErr } = await supabaseClient.auth.updateUser({ password: newPwd });
      if (updateErr) {
        let msg = updateErr.message;
        if (msg.includes('same as the old password')) msg = '新密码不能与旧密码相同';
        showToast('❌ 密码修改失败：' + msg, 'error');
        return;
      }
      if (data?.user) {
        currentUser = data.user;
        await fetchUserProfile();
        updateAuthUI();
      }
      resetForgotView();
      closeForgot();
      showToast('🎉 密码重置成功！已为您自动登录', 'success');
    } catch {
      showToast('❌ 重置失败，请稍后重试', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '验证并修改密码';
    }
  });
  forgotOverlay.addEventListener('click', e=>{ if(e.target===forgotOverlay) { resetForgotView(); closeForgot(); } });
  document.getElementById('copyWechat').addEventListener('click', ()=>{
    navigator.clipboard.writeText('GameTogether1').then(()=>{ showToast('✅ 已复制微信号', 'success'); }).catch(()=>{ showToast('✅ 微信号: GameTogether1', 'success'); });
  });
  document.getElementById('changePwdClose').addEventListener('click', closeChangePwd);
  changePwdOverlay.addEventListener('click', e=>{ if(e.target===changePwdOverlay) closeChangePwd(); });
  document.getElementById('changePwdForm').addEventListener('submit', handleChangePassword);
  document.getElementById('memberClose').addEventListener('click', closeMemberModal);
  memberOverlay.addEventListener('click', e=>{ if(e.target===memberOverlay) closeMemberModal(); });
  document.getElementById('gotoVipBtn').addEventListener('click', openVIPModal);
  document.getElementById('cancelMemberBtn').addEventListener('click', closeMemberModal);
  document.getElementById('vipClose').addEventListener('click', closeVIPModal);
  vipOverlay.addEventListener('click', e=>{ if(e.target===vipOverlay) closeVIPModal(); });
  document.getElementById('paidBtn').addEventListener('click', openOrderModal);
  document.getElementById('cancelOrder').addEventListener('click', closeOrderModal);
  orderOverlay.addEventListener('click', e=>{ if(e.target===orderOverlay) closeOrderModal(); });
  const orderDotsEl = document.getElementById('orderDots');
  if (orderDotsEl) {
    orderDotsEl.innerHTML = Array.from({ length: 32 }, (_, i) => `<div class="order-dot" data-idx="${i}"></div>`).join('');
  }
  const orderInput = document.getElementById('orderNumber');
  orderInput.addEventListener('input', () => { orderInput.value = orderInput.value.replace(/\D/g, ''); updateOrderDots(); });
  document.getElementById('submitOrder').addEventListener('click', submitOrder);
  setupInputValidation();
  setupPasswordStrength('registerPassword', 'passwordStrength', 'strengthIndicator');
  setupPasswordStrength('newPassword', 'changePwdStrength', 'changeStrengthIndicator');
}
async function loadSwitchData() {
  if (gamesGrid) {
    gamesGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:64px 0;color:#94a3b8;font-size:0.95rem;">正在加载 Switch 游戏库...</div>';
  }
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    gameTypes = Array.isArray(json.gameTypes) ? json.gameTypes : [];
    gamesData = Array.isArray(json.gamesData) ? json.gamesData : [];
  } catch (err) {
    console.error('加载 data.json 失败:', err);
    if (gamesGrid) {
      gamesGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:64px 0;color:#f87171;">加载游戏数据失败，请刷新重试</div>';
    }
    return false;
  }
  return true;
}

async function init() {
  resizeParticles();
  initParticles();
  animId = requestAnimationFrame(animateParticles);
  setupEvents();
  if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setTimeout(async () => {
          if (session?.user) {
            currentUser = session.user;
            await fetchUserProfile();
            updateAuthUI();
          }
          openChangePwd();
          showToast('ℹ️ 验证通过，请设置您的新密码', 'info');
        }, 0);
      }
    });
  }
  const [dataOk] = await Promise.all([loadSwitchData(), checkAuthStatus()]);
  if (dataOk) {
    renderTags();
    renderPage();
  }
}
window.addEventListener('resize', ()=>{ resizeParticles(); initParticles(); });
document.addEventListener('mousemove', e=>{ mouseX=e.clientX; mouseY=e.clientY; });
document.addEventListener('mouseleave', ()=>{ mouseX=-1000; mouseY=-1000; });
init();
