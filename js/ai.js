/* Assistente opcional: usa APIs no servidor e preserva o motor original de horários. */
(function (root) {
  'use strict';
  const E = root.EI, V = root.V, U = root.UI;
  const { esc, ic, Modal, toast, $ } = U;
  const answers = new Map();
  let active = null;
  const find = (list, id) => E.estado()[list].find(x => x.id === id);
  function build(key) {
    const c = E.conflitos().find(x => x.key === key);
    if (!c) throw new Error('Este conflito já foi resolvido. Atualize a central.');
    const s = E.estado(), options = [], seen = new Set();
    const lessons = c.aulaIds.map(id => find('aulas',id)).filter(Boolean).map(a => ({
      id:a.id, disciplina:a.disciplina, professor:find('professores',a.professorId)?.nome || 'Professor removido',
      turma:find('turmas',a.turmaId)?.nome || 'Turma removida', sala:find('salas',a.salaId)?.nome || 'Sala removida', horario:`${E.DIAS[a.dia]}, ${a.inicio}–${a.fim}`
    }));
    c.aulaIds.forEach(id => E.sugestoesParaAula(id,c.tipo).forEach(option => {
      const lesson = find('aulas',id), proposed = Object.assign({},lesson,option.patch);
      const identity = JSON.stringify([id,option.patch]);
      if (seen.has(identity) || E.validarAula(proposed) || E.conflitosDaAula(proposed).length) return;
      seen.add(identity); options.push({ id:`op_${options.length + 1}`, aulaId:id, texto:option.texto, patch:option.patch });
    }));
    const context = { school:s.config.nomeEscola, conflict:{ key:c.key, tipo:c.tipo, titulo:c.titulo, descricao:c.descricao }, lessons, options:options.map(({patch,...option}) => option) };
    return { context, options, fingerprint:JSON.stringify(context) };
  }
  async function request(action, extra = {}, signal) {
    let response;
    try { response = await fetch('/api/school-ai',{ method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ action,...extra }), signal }); }
    catch (error) { if (error.name === 'AbortError') throw error; throw new Error('Não foi possível acessar o servidor. Confira sua conexão.'); }
    if (!response.ok) {
      let data; try { data = await response.json(); } catch { throw new Error('A IA precisa do servidor da Vercel ou de npm run dev. Live Server oferece apenas as telas locais.'); }
      throw new Error(data.error || 'Não foi possível concluir a operação.');
    }
    return response;
  }
  const status = async () => (await request('status')).json();
  function stop() { if (active) active.controller?.abort(); active = null; }
  function fail(message) { const el = $('#ai-status'); if (el) { el.textContent = message; el.classList.add('txt-perigo'); } }
  V.acoes['ai-access'] = () => {
    if (!E.pode('admin')) return toast('Solicite à gestão a autorização da IA.','erro');
    stop();
    Modal.abrir('Autorizar assistente da gestão', `<p class="muted">Informe o código privado configurado pela gestão no servidor. As chaves da OpenAI e do Resend nunca são digitadas aqui.</p><form data-form="ai-access"><label class="ai-code-label">Código privado<input name="code" type="password" required minlength="32" maxlength="256" autocomplete="off"></label><p id="ai-status" role="status" aria-live="polite"></p><div class="dlg-rodape"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn btn-primario" type="submit">Autorizar por 8 horas</button></div></form><p class="muted peq">A sessão fica em um cookie protegido. Não compartilhe o código com visitantes do site.</p>`,{aoFechar:stop});
  };
  V.forms['ai-access'] = async form => {
    const button = form.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const response = await request('login',{code:new FormData(form).get('code')}); const data = await response.json();
      form.reset(); Modal.fechar(); toast(`Gestão autorizada. ${data.provider === 'gemini' ? 'Gemini' : 'OpenAI'} ${data.ai ? 'configurada' : 'aguardando chave'}; e-mail ${data.email ? 'configurado' : 'aguardando configuração'}.`);
    } catch (error) { fail(error.message); } finally { button.disabled = false; }
  };
  V.acoes['ai-disconnect'] = async () => {
    try { await request('logout'); answers.clear(); stop(); toast('Sessão da IA encerrada.'); } catch (error) { toast(error.message,'erro'); }
  };
  const optionsHTML = options => options.length ? `<div class="ai-options">${options.map(option => `<div><p><b>${esc(option.id)}</b> · ${esc(option.texto)}</p><button type="button" class="btn btn-sm" data-acao="ai-apply" data-option="${esc(option.id)}">Revisar e aplicar</button></div>`).join('')}</div>` : '<p class="muted">Nenhuma alternativa sem conflitos foi encontrada pelo motor atual. Revise os cadastros ou edite a aula manualmente.</p>';
  V.acoes['ai-analyze'] = async el => {
    if (!E.pode('editar')) return;
    stop();
    let snapshot;
    try { snapshot = build(el.dataset.key); } catch (error) { return toast(error.message,'erro'); }
    const run = { ...snapshot, key:el.dataset.key, controller:new AbortController(), text:'', complete:false };
    active = run;
    Modal.abrir('Assistente de resolução', `<div class="ai-heading"><span class="pilula est-livre">IA + validação de horários</span><p>${esc(snapshot.context.conflict.titulo)}</p></div><p class="muted peq">A análise será escrita progressivamente. A IA recomenda; a equipe confirma qualquer alteração. Nomes e horários envolvidos serão enviados ao provedor de IA configurado no servidor.</p><p id="ai-status" role="status" aria-live="polite">Conectando à IA…</p><div id="ai-answer" class="ai-answer" aria-label="Análise detalhada" tabindex="0"></div><details class="ai-options-box"><summary>Alternativas validadas na grade atual (${snapshot.options.length})</summary>${optionsHTML(snapshot.options)}</details><div class="dlg-rodape"><button type="button" class="btn" data-fechar>Fechar</button><button type="button" class="btn" data-acao="ai-refresh" data-key="${esc(run.key)}">Atualizar análise</button></div>`,{classe:'largo',aoFechar:stop});
    try {
      const cache = answers.get(run.fingerprint);
      if (cache) { run.text = cache; run.complete = true; $('#ai-answer').textContent = cache; $('#ai-status').textContent = 'Análise concluída para esta mesma grade.'; return; }
      const response = await request('analyze',{context:run.context},run.controller.signal);
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value,{stream:true});
        let boundary;
        while ((boundary = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0,boundary); buffer = buffer.slice(boundary + 2);
          const event = block.split('\n').find(x => x.startsWith('event:'))?.slice(6).trim();
          const payload = block.split('\n').filter(x => x.startsWith('data:')).map(x => x.slice(5).trim()).join('\n');
          if (!payload) continue;
          const data = JSON.parse(payload);
          if (active !== run || run.controller.signal.aborted) return;
          if (event === 'delta') { run.text += data.text; $('#ai-answer').textContent = run.text; $('#ai-status').textContent = 'A IA está analisando as alternativas…'; }
          if (event === 'error') throw new Error(data.message);
          if (event === 'done') { run.complete = true; $('#ai-status').textContent = data.message; }
        }
      }
      if (!run.complete || !run.text.trim()) throw new Error('Resposta incompleta. Tente atualizar a análise.');
      if (answers.size >= 5) answers.delete(answers.keys().next().value);
      answers.set(run.fingerprint,run.text);
    } catch (error) { if (error.name !== 'AbortError' && active === run) fail(error.message); }
  };
  V.acoes['ai-refresh'] = el => V.acoes['ai-analyze'](el);
  V.acoes['ai-apply'] = async el => {
    if (!E.pode('editar') || !active) return;
    const run = active;
    try {
      const current = build(run.key);
      if (current.fingerprint !== run.fingerprint) throw new Error('A grade mudou. Atualize a análise antes de aplicar.');
      const option = current.options.find(x => x.id === el.dataset.option);
      if (!option) throw new Error('Alternativa indisponível. Atualize a análise.');
      const ok = await Modal.confirmar({ titulo:'Aplicar alternativa?', texto:`${esc(option.texto)}. A grade e os conflitos serão recalculados.`,botao:'Aplicar alteração' });
      if (!ok || active !== run) return;
      const refreshed = build(run.key);
      if (refreshed.fingerprint !== run.fingerprint) throw new Error('A grade mudou durante a confirmação. Atualize a análise.');
      const lesson = find('aulas',option.aulaId), proposed = Object.assign({},lesson,option.patch);
      if (E.validarAula(proposed) || E.conflitosDaAula(proposed).length) throw new Error('Esta alternativa já não está livre. Atualize a análise.');
      Modal.fechar(); E.aplicarPatchAula(option.aulaId,option.patch); root.App.render(); toast('Alternativa aplicada e conflitos verificados novamente.');
    } catch (error) { toast(error.message,'erro'); }
  };
  V.acoes['ai-notify'] = async el => {
    if (!E.pode('admin')) return toast('Somente a gestão pode confirmar os avisos.','erro');
    stop();
    let run;
    try { run = {...build(el.dataset.key),key:el.dataset.key}; } catch (error) { return toast(error.message,'erro'); }
    active = run;
    Modal.abrir('Revisar aviso por e-mail', '<p id="ai-status" role="status" aria-live="polite">Conferindo a autorização e os destinatários…</p>',{classe:'largo',aoFechar:stop});
    try {
      const data = await status(); if (active !== run) return;
      if (!data.email) throw new Error('O envio ainda não está configurado. Consulte ATIVAR-IA.md.');
      const s = E.estado();
      const ids = new Set(run.context.lessons.map(x => find('aulas',x.id)?.professorId));
      const contacts = [...s.professores.filter(x => ids.has(x.id)),...s.usuarios.filter(x => x.perfil === 'gestor')];
      const known = new Map(contacts.filter(x => x.email).map(x => [x.email.trim().toLowerCase(),x.nome]));
      const recipients = [...known.keys()].filter(x => data.recipients.includes(x));
      const missing = [...known.keys()].filter(x => !data.recipients.includes(x));
      run.analysis = answers.get(run.fingerprint) || '';
      $('#dlg .dlg-corpo').innerHTML = `<p class="muted">O envio só acontece quando você clicar em Confirmar envio. Cada destinatário recebe um aviso separado.</p><form data-form="ai-notify"><fieldset class="ai-recipients"><legend>Professores envolvidos e gestão autorizados</legend>${recipients.length ? recipients.map(email => `<label><input type="checkbox" name="recipient" value="${esc(email)}" checked> ${esc(known.get(email))} · ${esc(email)}</label>`).join('') : '<p>Nenhum e-mail dos envolvidos foi autorizado. Cadastre os endereços reais e configure MAIL_ALLOWED_RECIPIENTS.</p>'}</fieldset>${missing.length ? `<p class="muted peq">Não autorizados no servidor: ${missing.map(esc).join(', ')}. Corrija os cadastros ou a lista na Vercel.</p>` : ''}<details class="ai-mail-preview" open><summary>Prévia do aviso</summary><h3>${esc(run.context.conflict.titulo)}</h3><p>${esc(run.context.conflict.descricao)}</p><ul>${run.context.lessons.map(x => `<li>${esc(x.disciplina)} · ${esc(x.professor)} · ${esc(x.turma)} · ${esc(x.sala)} · ${esc(x.horario)}</li>`).join('')}</ul><h4>Alternativas para revisão</h4><ul>${run.options.map(x => `<li>${esc(x.id)} · ${esc(x.texto)}</li>`).join('') || '<li>Revisão manual necessária.</li>'}</ul>${run.analysis ? `<h4>Análise da IA incluída no aviso</h4><div class="ai-answer">${esc(run.analysis)}</div>` : '<p class="muted peq">Este aviso inclui as alternativas do motor de horários. Para incluir uma análise da IA, conclua a análise antes de abrir o aviso.</p>'}<p class="muted peq">Nenhuma aula será alterada por este aviso.</p></details><p id="ai-status" role="status" aria-live="polite"></p><div class="dlg-rodape"><button type="button" class="btn" data-fechar>Cancelar</button><button class="btn btn-primario" type="submit" ${recipients.length ? '' : 'disabled'}>Confirmar envio</button></div></form>`;
    } catch (error) { if (active === run) fail(error.message); }
  };
  V.forms['ai-notify'] = async form => {
    const run = active; if (!E.pode('admin') || !run) return;
    const button = form.querySelector('[type="submit"]'); button.disabled = true;
    try {
      const current = build(run.key);
      if (current.fingerprint !== run.fingerprint) throw new Error('A grade mudou. Feche e revise o aviso novamente.');
      const recipients = new FormData(form).getAll('recipient');
      if (!recipients.length || recipients.length > 10) throw new Error('Selecione de 1 a 10 destinatários.');
      const response = await request('notify',{context:run.context,recipients,confirmed:true,analysis:run.analysis || undefined});
      const result = await response.json();
      if (active !== run) return;
      $('#ai-status').textContent = `${result.message} Aceitos: ${result.accepted.length}. Falhas: ${result.failed.length}.${result.failed.length ? ' Falharam: '+result.failed.join(', ') : ''}`;
      form.querySelectorAll('[name="recipient"]').forEach(input => { if (result.accepted.some(x => x.email === input.value)) { input.checked = false; input.disabled = true; } });
      if (!result.failed.length) button.hidden = true;
      else button.textContent = 'Tentar novamente os envios que falharam';
    } catch (error) { if (active === run) fail(error.message); } finally { button.disabled = false; }
  };
  function changed() {
    if (!active || !document.querySelector('#dlg[open]')) return;
    try { if (build(active.key).fingerprint === active.fingerprint) return; } catch { /* conflito resolvido */ }
    active.controller?.abort(); active.complete = false;
    const message = $('#ai-status'); if (message) { message.textContent = 'A grade mudou. A análise/prévia anterior está desatualizada. Atualize a análise ou reabra o aviso.'; message.classList.add('txt-perigo'); }
    document.querySelectorAll('#dlg [data-acao="ai-apply"],#dlg form[data-form="ai-notify"] button[type="submit"]').forEach(x => { x.disabled = true; });
  }
  E.aoMudar(changed);
  root.addEventListener('storage',changed);
  // Não mantém autorização de IA após sair do sistema, mesmo com conta demo.
  const originalLogout = root.App.acoes.sair;
  root.App.acoes.sair = async () => { stop(); answers.clear(); try { await request('logout'); } catch { /* permite sair também offline */ } originalLogout(); };
})(window);
