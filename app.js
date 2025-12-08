// app.js - Supabase-integrated rewrite for BZM
const SUPABASE_URL = "https://dsufsoxljlvryovrytgi.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRzdWZzb3hsamx2cnlvdnJ5dGdpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUxMjk4NjMsImV4cCI6MjA4MDcwNTg2M30.eYCf8bNoAO_XaEqQo3VTwMezrpKbMIw-6HFeDT_zXYQ";

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);

// expected IDs (no-op if missing)
const loginBtn = $("login-btn");
const loginEmail = $("login-email");
const loginPass = $("login-pass");
const regName = $("reg-name");
const regEmail = $("reg-email");
const regPass = $("reg-pass");
const regRef = $("reg-ref");
const payBtn = $("pay-btn");
const selectedCard = $("selected-card");
const userInfo = $("user-info");
const userRefcode = $("user-refcode");
const userCards = $("user-cards");
const requestBonusBtn = $("request-bonus-btn");
const logoutBtn = $("logout-btn");
const saveAdminBtn = $("save-admin");
const priceDiamondIn = $("price-diamond");
const priceGoldIn = $("price-gold");
const priceSilverIn = $("price-silver");
const bonusDiamondIn = $("bonus-diamond");
const bonusGoldIn = $("bonus-gold");
const bonusSilverIn = $("bonus-silver");
const paypalClientIn = $("paypal-client");
const paypalSilverUrl = $("paypal-silver-url");
const paypalGoldUrl = $("paypal-gold-url");
const paypalDiamondUrl = $("paypal-diamond-url");
const adminCreateFreeBtn = $("admin-create-free");
const adminFreeName = $("admin-free-name");
const adminFreeEmail = $("admin-free-email");
const adminFreePass = $("admin-free-pass");
const adminFreeCard = $("admin-free-card");
const adminFreeCount = $("admin-free-count");
const genBtn = $("gen-btn");
const genEmail = $("gen-email");
const genType = $("gen-type");
const genCount = $("gen-count");
const bonusRequestsEl = $("bonus-requests");
const usersCodesEl = $("users-codes");

const ADMIN_PASSWORD = "zino#mouloud#sofyan#";

// DB helpers
async function ensureSettingsRow(){
    const { data, error } = await supabase.from('settings').select('*').eq('id',1).maybeSingle();
    if(error){ console.error('ensureSettingsRow', error); return null; }
    if(!data){
        const defaults = { id:1, price_diamond:200, price_gold:100, price_silver:50, bonus_diamond:600, bonus_gold:300, bonus_silver:150, paypal_client:'', paypal_url_silver:'', paypal_url_gold:'', paypal_url_diamond:'' };
        const { error: e } = await supabase.from('settings').insert([defaults]);
        if(e) console.error('insert default settings', e);
        return defaults;
    }
    return data;
}

async function fetchSettings(){
    const { data, error } = await supabase.from('settings').select('*').eq('id',1).maybeSingle();
    if(error) console.error('fetchSettings', error);
    return data || null;
}

async function upsertSettings(obj){
    obj.id = 1;
    const { data, error } = await supabase.from('settings').upsert(obj).select().limit(1);
    if(error) console.error('upsertSettings', error);
    return data;
}

async function fetchUserByEmail(email){
    if(!email) return null;
    const { data, error } = await supabase.from('users').select('*').eq('email', email).limit(1).maybeSingle();
    if(error) console.error('fetchUserByEmail', error);
    return data || null;
}

async function createUser(userObj){
    const { data, error } = await supabase.from('users').insert([userObj]).select().limit(1);
    if(error){ console.error('createUser', error); throw error; }
    return (data && data[0])? data[0] : null;
}

async function incrementReferralsByRefCode(refCode){
    if(!refCode) return null;
    const { data: refUser, error } = await supabase.from('users').select('*').eq('ref_code', refCode).limit(1).maybeSingle();
    if(error) console.error('incrementReferrals lookup', error);
    if(!refUser) return null;
    const { data, error: e2 } = await supabase.from('users').update({ referrals: (refUser.referrals||0)+1 }).eq('id', refUser.id).select().limit(1);
    if(e2) console.error('incrementReferrals update', e2);
    return data && data[0] ? data[0] : null;
}

async function fetchCardsForUser(userId){
    if(!userId) return [];
    const { data, error } = await supabase.from('cards').select('*').eq('user_id', userId).order('created_at', { ascending:false });
    if(error) console.error('fetchCardsForUser', error);
    return data || [];
}

async function fetchAllCards(){
    const { data, error } = await supabase.from('cards').select('*').order('created_at',{ascending:false});
    if(error) console.error('fetchAllCards', error);
    return data || [];
}

async function insertCardsForUser(user_id, codes, card_type){
    const rows = codes.map(c=>({ user_id, code: c, card_type, name: c, price: null, description: null }));
    const { data, error } = await supabase.from('cards').insert(rows);
    if(error) console.error('insertCardsForUser', error);
    return data;
}

async function generateCodes(count, type){
    const arr=[];
    for(let i=0;i<count;i++){ arr.push(`${type.toUpperCase()}-${Math.random().toString(36).slice(2,9).toUpperCase()}`); }
    return arr;
}

// UI helpers
function setCurrentUser(user){
    if(!user){ localStorage.removeItem('bzm_current_email'); window._bzm_user=null; if(userInfo) userInfo.innerText=''; if(userRefcode) userRefcode.innerText=''; return; }
    window._bzm_user = user;
    localStorage.setItem('bzm_current_email', user.email);
    if(userInfo) userInfo.innerText = `Logged: ${user.name || user.email}`;
    if(userRefcode) userRefcode.innerText = user.ref_code || '—';
}

function renderCards(cards){
    if(!userCards) return;
    userCards.innerHTML='';
    if(!cards || cards.length===0){ userCards.innerHTML='<p>No cards</p>'; return; }
    cards.forEach(c=>{
        const el = document.createElement('div');
        el.className='card-pill';
        el.innerText = `${c.name || c.card_type || 'Card'} — ${c.price ? '$'+c.price : ''} ${c.description? ' • '+c.description : ''}`;
        userCards.appendChild(el);
    });
}

async function populateCardSelect(){
    const s = await fetchSettings();
    const sel = selectedCard;
    if(!sel) return;
    sel.innerHTML = `
        <option value="">Select a card</option>
        <option value="diamond">Diamond — $${s?.price_diamond ?? 200}</option>
        <option value="gold">Gold — $${s?.price_gold ?? 100}</option>
        <option value="silver">Silver — $${s?.price_silver ?? 50}</option>
    `;
}

// Flows
async function signupAndOpenPay(){
    const name = (regName && regName.value||'').trim();
    const email = (regEmail && regEmail.value||'').trim().toLowerCase();
    const password = (regPass && regPass.value||'');
    const referral = (regRef && regRef.value||'').trim();
    const card = (selectedCard && selectedCard.value) || '';
    if(!name || !email || !password || !card) return alert('Please fill name, email, password and choose a card.');
    const existing = await fetchUserByEmail(email);
    if(existing) return alert('Email already exists. Please login.');
    const ref_code = Math.random().toString(36).slice(2,10).toUpperCase();
    const userObj = { name, email, password, card_type: card, referrals:0, ref_code, paypal_email:null, bonus_requested:false };
    const created = await createUser(userObj);
    if(!created) return alert('Could not create account');
    if(referral) await incrementReferralsByRefCode(referral);
    setCurrentUser(created);
    alert('Account created. Now you can proceed to payment.');
    const s = await fetchSettings();
    const map = { diamond: s?.paypal_url_diamond, gold: s?.paypal_url_gold, silver: s?.paypal_url_silver };
    const url = map[card];
    if(url) window.open(url + (url.includes('?') ? '&' : '?') + `email=${encodeURIComponent(email)}&name=${encodeURIComponent(name)}`, '_blank');
}

async function loginFlow(){
    const email = (loginEmail && loginEmail.value||'').trim().toLowerCase();
    const password = (loginPass && loginPass.value||'');
    if(!email || !password) return alert('Enter email and password');
    const user = await fetchUserByEmail(email);
    if(!user) return alert('Login failed');
    if(user.password !== password) return alert('Login failed');
    setCurrentUser(user);
    const cards = await fetchCardsForUser(user.id);
    renderCards(cards);
    alert('Logged in');
}

function logoutFlow(){ setCurrentUser(null); alert('Logged out'); }

async function adminSave(){
    const pass = prompt('Enter admin password:');
    if(pass !== ADMIN_PASSWORD) return alert('Wrong password');
    const obj = {
        price_diamond: Number(priceDiamondIn?.value) || 200,
        price_gold: Number(priceGoldIn?.value) || 100,
        price_silver: Number(priceSilverIn?.value) || 50,
        bonus_diamond: Number(bonusDiamondIn?.value) || 600,
        bonus_gold: Number(bonusGoldIn?.value) || 300,
        bonus_silver: Number(bonusSilverIn?.value) || 150,
        paypal_client: paypalClientIn?.value || '',
        paypal_url_silver: paypalSilverUrl?.value || '',
        paypal_url_gold: paypalGoldUrl?.value || '',
        paypal_url_diamond: paypalDiamondUrl?.value || ''
    };
    await upsertSettings(obj);
    alert('Settings saved');
    await populateCardSelect();
}

async function adminCreateFree(){
    const name = (adminFreeName && adminFreeName.value||'').trim();
    const email = (adminFreeEmail && adminFreeEmail.value||'').trim().toLowerCase();
    const pass = (adminFreePass && adminFreePass.value)|| Math.random().toString(36).slice(2,8);
    const cardType = (adminFreeCard && adminFreeCard.value) || 'silver';
    const count = Number(adminFreeCount && adminFreeCount.value) || 5;
    if(!name || !email) return alert('Enter name and email');
    const existing = await fetchUserByEmail(email);
    if(existing) return alert('Email exists');
    const ref = Math.random().toString(36).slice(2,10).toUpperCase();
    const created = await createUser({ name, email, password: pass, card_type: cardType, referrals:0, ref_code: ref, paypal_email:null, bonus_requested:false });
    if(!created) return alert('Could not create');
    const codes = await generateCodes(count, cardType);
    await insertCardsForUser(created.id, codes, cardType);
    alert(`Created ${email} with ${count} ${cardType} cards`);
    adminFreeName.value=''; adminFreeEmail.value=''; adminFreePass.value=''; adminFreeCount.value='5';
}

async function genForExisting(){
    const email = (genEmail && genEmail.value||'').trim().toLowerCase();
    const type = (genType && genType.value) || 'silver';
    const count = Number(genCount && genCount.value) || 5;
    const user = await fetchUserByEmail(email);
    if(!user) return alert('User not found');
    const codes = await generateCodes(count, type);
    await insertCardsForUser(user.id, codes, type);
    alert(`${count} codes generated for ${email}`);
}

async function loadBonusRequests(){
    if(!bonusRequestsEl) return;
    const { data, error } = await supabase.from('users').select('*').eq('bonus_requested', true);
    if(error) return console.error('loadBonusRequests', error);
    bonusRequestsEl.innerHTML = '';
    data.forEach(u => {
        const div = document.createElement('div');
        div.className='user-block';
        div.innerHTML = `<div><b>${u.name} (${u.email})</b> — referrals: ${u.referrals || 0}</div>
          <div class="user-codes">PayPal: ${u.paypal_email || '—'}</div>
          <div><button data-email="${u.email}" class="approve-btn btn">Approve Payout</button></div>`;
        bonusRequestsEl.appendChild(div);
    });
    document.querySelectorAll('.approve-btn').forEach(b=>{ b.onclick = async ()=>{ const email = b.dataset.email; const u = await fetchUserByEmail(email); if(!u) return alert('User not found'); await supabase.from('users').update({ bonus_requested:false }).eq('id', u.id); alert('Marked as paid'); loadBonusRequests(); }; });
}

async function loadUsersAndCodes(){
    if(!usersCodesEl) return;
    const users = await supabase.from('users').select('*').order('created_at',{ascending:false});
    const codes = await supabase.from('cards').select('*').order('created_at',{ascending:false});
    usersCodesEl.innerHTML = '';
    users.data.forEach(u=>{
        const div = document.createElement('div');
        div.className='user-block';
        const userCodes = codes.data.filter(c=>c.user_id === u.id).map(c=>c.code).join(', ');
        div.innerHTML = `<div><b>${u.name} (${u.email})</b><div>Ref: ${u.ref_code} — referrals: ${u.referrals||0}</div><div class="user-codes">${userCodes || '—'}</div></div>`;
        usersCodesEl.appendChild(div);
    });
}

async function requestBonus(){
    const u = window._bzm_user;
    if(!u) return alert('Login first');
    const paypal = prompt('Enter your PayPal email to receive the reward:');
    if(!paypal) return alert('Cancelled');
    if((u.referrals||0) < 5) return alert('You must have 5 referrals to request the bonus.');
    await supabase.from('users').update({ paypal_email: paypal, bonus_requested:true }).eq('id', u.id);
    const updated = await fetchUserByEmail(u.email);
    setCurrentUser(updated);
    alert('Bonus request sent. Admin will review.');
}

async function refreshAll(){
    const cur = window._bzm_user;
    if(cur && cur.id){
        const my = await fetchCardsForUser(cur.id);
        renderCards(my);
    } else {
        const all = await fetchAllCards();
        renderCards(all);
    }
}

if(payBtn) payBtn.addEventListener('click', signupAndOpenPay);
if(loginBtn) loginBtn.addEventListener('click', loginFlow);
if(logoutBtn) logoutBtn.addEventListener('click', logoutFlow);
if(saveAdminBtn) saveAdminBtn.addEventListener('click', adminSave);
if(adminCreateFreeBtn) adminCreateFreeBtn.addEventListener('click', adminCreateFree);
if(genBtn) genBtn.addEventListener('click', genForExisting);
if(requestBonusBtn) requestBonusBtn.addEventListener('click', requestBonus);

async function boot(){
    await ensureSettingsRow();
    await populateCardSelect();
    await refreshAll();
    const em = localStorage.getItem('bzm_current_email');
    if(em){ const u = await fetchUserByEmail(em); if(u){ setCurrentUser(u); const my = await fetchCardsForUser(u.id); renderCards(my); } }
    try{
        const channel = supabase.channel('bzm-ch')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, payload=>{ console.log('settings changed', payload); populateCardSelect(); })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'cards' }, payload=>{ console.log('cards changed', payload); refreshAll(); });
        await channel.subscribe();
        console.log('Realtime OK');
    }catch(e){ console.warn('Realtime failed', e); }
}
boot();

export {};
