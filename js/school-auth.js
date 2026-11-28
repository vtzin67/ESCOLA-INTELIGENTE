(function (root) {
  'use strict';
  const SESSION_KEY = 'ei.supabase.session.v1';
  let config = null, session = null, revision = null, saveTimer = null, polling = null, writing = false, loading = false, dirty = false, initPromise = null, resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const readSession = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } };
  const saveSession = value => { session = value; try { value ? sessionStorage.setItem(SESSION_KEY, JSON.stringify(value)) : sessionStorage.removeItem(SESSION_KEY); } catch {} };
  async function getConfig() {
    if (config) return config;
    const response = await fetch('/api/school-data', {cache:'no-store',signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw new Error('Autenticação e sincronização ainda não configuradas.');
    config = await response.json();
    if (!/^https:\/\//.test(config.url || '') || !config.publishableKey) throw new Error('Configuração do Supabase inválida.');
    return config;
  }
  async function request(path, options = {}, token) {
    const c = await getConfig();
    const response = await fetch(c.url.replace(/\/$/, '') + path, { ...options, headers: { apikey:c.publishableKey, ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(options.headers || {}) } });
    let body = null; try { body = await response.json(); } catch {}
    if (!response.ok) throw new Error(body?.msg || body?.message || body?.error_description || body?.hint || 'Não foi possível concluir a operação.');
    return body;
  }
  async function refresh() {
    if (!session?.refresh_token) throw new Error('Sua sessão expirou. Entre novamente.');
    const data = await request('/auth/v1/token?grant_type=refresh_token', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token})});
    saveSession(data); return data;
  }
  async function authed(path, options = {}) {
    if (!session?.access_token) throw new Error('Entre com sua conta para continuar.');
    try { return await request(path, options, session.access_token); }
    catch (error) {
      if (/expir|jwt|token/i.test(error.message)) { await refresh(); return request(path, options, session.access_token); }
      throw error;
    }
  }
  async function profileFor(user) {
    const rows = await authed(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&active=eq.true&select=id,display_name,role,professor_id`);
    if (!Array.isArray(rows) || !rows.length) throw new Error('Sua conta ainda não foi liberada pela gestão da escola.');
    const p = rows[0];
    if (!['gestor','coordenacao','professor'].includes(p.role)) throw new Error('O perfil da sua conta não é válido.');
    return {id:p.id,nome:p.display_name || user.email,email:user.email,perfil:p.role,professorId:p.professor_id || null,remote:true};
  }
  async function fetchState() {
    const rows = await authed('/rest/v1/school_state?id=eq.main&select=payload,revision');
    if (Array.isArray(rows) && rows.length) {
      revision = Number(rows[0].revision);
      loading = true; root.EI.aplicarEstadoRemoto(rows[0].payload); loading = false;
      return true;
    }
    revision = null;
    return false;
  }
  function cleanState() {
    const state = JSON.parse(root.EI.exportar());
    state.usuarios = [];
    return state;
  }
  async function saveState() {
    if (!session?.access_token || !root.EI.pode('editar')) { dirty = false; return; }
    if (writing) { clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 350); return; }
    writing = true;
    dirty = false;
    try {
      const payload = cleanState();
      if (revision === null) {
        const rows = await authed('/rest/v1/school_state?on_conflict=id', {method:'POST',headers:{'Content-Type':'application/json','Prefer':'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({id:'main',payload,revision:1})});
        if (Array.isArray(rows) && rows.length) revision = Number(rows[0].revision);
        else await fetchState();
      } else {
        const rows = await authed(`/rest/v1/school_state?id=eq.main&revision=eq.${revision}`, {method:'PATCH',headers:{'Content-Type':'application/json','Prefer':'return=representation'},body:JSON.stringify({payload,revision:revision+1,updated_at:new Date().toISOString()})});
        if (!Array.isArray(rows) || !rows.length) { await fetchState(); root.UI.toast('Outra pessoa atualizou os dados. A versão mais recente foi carregada; refaça sua última alteração para enviá-la.', 'aviso'); return; }
        revision = Number(rows[0].revision);
      }
    } catch (error) { root.UI.toast(`Não foi possível sincronizar com o banco: ${error.message}`, 'erro'); }
    finally { writing = false; if (dirty) { clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 350); } }
  }
  function scheduleSave() { if (loading) return; dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(saveState, 500); }
  function startPolling() {
    clearInterval(polling);
    polling = setInterval(async () => {
      if (!session?.access_token || writing || document.querySelector('dialog[open]')) return;
      try {
        const rows = await authed('/rest/v1/school_state?id=eq.main&select=payload,revision');
        if (Array.isArray(rows) && rows.length && Number(rows[0].revision) > Number(revision || 0)) {
          revision = Number(rows[0].revision); loading = true; root.EI.aplicarEstadoRemoto(rows[0].payload); loading = false;
          root.UI.toast('Os dados da escola foram atualizados.', 'ok');
        }
      } catch {}
    }, 15000);
  }
  async function login(email, password) {
    const data = await request('/auth/v1/token?grant_type=password', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    saveSession(data);
    try {
      const user = await profileFor(data.user);
      root.EI.usarUsuarioRemoto(user);
      await fetchState();
      if (revision === null && root.EI.pode('editar')) await saveState();
      startPolling();
      return user;
    } catch (error) { saveSession(null); root.EI.usarUsuarioRemoto(null); throw error; }
  }
  async function restore() {
    if (!session) session = readSession();
    if (!session?.access_token) return null;
    try {
      const data = await authed('/auth/v1/user');
      const user = await profileFor(data); root.EI.usarUsuarioRemoto(user); await fetchState(); startPolling(); return user;
    } catch { saveSession(null); return null; }
  }
  async function logout() { clearInterval(polling); const token = session?.access_token; saveSession(null); revision = null; try { if (token) await request('/auth/v1/logout',{method:'POST'}, token); } catch {} root.EI.usarUsuarioRemoto(null); }
  function initialize() {
    if (initPromise) return initPromise;
    initPromise = (async () => { try {
      await getConfig();
      const demo = document.querySelector('[data-acao="login-demo"]'); if (demo) demo.hidden = true;
      const demoPanel = document.querySelector('.acesso-rapido'); if (demoPanel) demoPanel.hidden = true;
      const disclaimer = document.querySelector('.login-seguranca'); if (disclaimer) disclaimer.hidden = true;
      const intro = document.querySelector('.login-form .muted'); if (intro) intro.textContent = 'Entre com sua conta autorizada pela equipe gestora.';
      const user = await restore(); if (user) { root.EI.usarUsuarioRemoto(user); root.App.render(); }
    } catch { /* Sem configuração, o site segue em modo de demonstração local. */ }
    finally { resolveReady(); } })();
    return initPromise;
  }
  root.EI_SYNC = {scheduleSave};
  root.SchoolAuth = { get configured(){return !!config;}, ready, initialize, login, logout, token:()=>session?.access_token || null };
  document.addEventListener('DOMContentLoaded', initialize, {once:true});
  if (root.document?.readyState === 'complete' || root.document?.readyState === 'interactive') setTimeout(initialize,0);
  root.EI?.aoMudar(scheduleSave);
})(window);
