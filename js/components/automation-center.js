(function(A,B,N,S){
 'use strict';const e=N.e;
 const labels={recurring:'Tagihan sewa otomatis',reminders:'Pengingat & tindak lanjut'},status={succeeded:'Berhasil',partial:'Sebagian selesai',failed:'Gagal',running:'Berjalan',disabled:'Nonaktif',locked:'Eksekusi lain berjalan'};
 const time=t=>t?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'}).format(new Date(t))+' WIB':'Belum ada';
 const shell=B.shell;B.shell=(role,page,body)=>{
  const html=shell(role,page,body);if(role!=='admin')return html;
  const template=document.createElement('template');template.innerHTML=html;const nav=template.content.querySelector('.sidebar nav');
  if(nav){const link=document.createElement('a');link.href='#/admin/automation';link.className='side-link'+(page==='automation'?' active':'');link.innerHTML=N.icon('settings')+'<span>Automation Center</span>';nav.append(link);}return template.innerHTML;
 };
 const load=B.loadWorkspace;B.loadWorkspace=async(role,page,signal)=>{
  if(role!=='admin'||page!=='automation')return load(role,page,signal);
  if(!await S.check())return {role,page,automationPending:true};
  return {role,page,automation:await S.overview(signal)};
 };
 const workspace=B.workspace;B.workspace=d=>{
  if(d.role!=='admin'||d.page!=='automation')return workspace(d);
  const heading=N.heading('ADMINISTRATOR','Automation Center','Pantau tagihan otomatis, pengingat dan tindak lanjut operasional.','<button class="btn btn-outline" data-auto-action="refresh">Muat ulang status</button>');
  if(d.automationPending)return B.shell('admin','automation',heading+B.panel('Otomasi belum tersedia','<p>Backend otomasi belum diterapkan. Data dan fitur yang sudah tersedia tetap dapat digunakan.</p><p>Aktivasi jadwal dilakukan operator setelah pemeriksaan konfigurasi dan persetujuan.</p>'));
  const data=d.automation,jobs=data.jobs||[],runs=data.runs||[],cron=data.cron_jobs||[];
  const cards=jobs.map(j=>{const registered=cron.find(c=>c.name===(j.job_name==='recurring'?'ngekosaja-generate-recurring-invoices':'ngekosaja-generate-payment-reminders')),active=j.enabled&&registered?.active;return B.panel(labels[j.job_name]||j.job_name,`${N.badge(active?'Aktif':'Nonaktif')}<dl class="b-summary"><dt>Jadwal WIB</dt><dd>${j.job_name==='recurring'?'Tanggal 1, 08.00':'Setiap hari, 08.15'}</dd><dt>Cron terdaftar</dt><dd>${registered?'Ya':'Belum'}</dd><dt>Kill switch</dt><dd>${j.enabled?'Diizinkan':'Nonaktif'}</dd><dt>Eksekusi terakhir</dt><dd>${e(time(j.last_run?.started_at))}</dd><dt>Terakhir berhasil</dt><dd>${e(time(j.last_successful_run))}</dd><dt>Rencana berikutnya</dt><dd>${e(time(j.next_planned_at))}${active?'':' (belum aktif)'}</dd></dl><p class="field-help">${j.job_name==='reminders'?'Reminder in-app H-3, hari H dan overdue. Tindak lanjut keluhan: '+(j.complaint_followups?'tersedia':'nonaktif')+'.':'Periode bulan kalender Jakarta, tanpa membuat pembayaran.'}</p>`);}).join('');
  const history=B.table(['Waktu WIB','Automation','Status','Durasi','Diproses','Dibuat','Dilewati','Error / tertunda'],runs.map(r=>[e(time(r.started_at)),e(labels[r.job_name]||r.job_name),N.badge(status[r.status]||r.status),r.duration_ms==null?'—':e((Number(r.duration_ms)/1000).toFixed(2))+' dtk',e(r.processed),e(r.created),e(r.skipped),e(r.errors)+' / '+e(r.deferred)]));
  const errors=runs.filter(r=>Number(r.errors)>0).map(r=>`<p>${e(time(r.started_at))}: ${e((r.error_summary||[]).map(x=>x.scope+' ('+x.code+')').join(', '))}</p>`).join('');
  const cronRuns=B.table(['Job','Mulai WIB','Selesai WIB','Status scheduler'],(data.cron_runs||[]).map(r=>[e(r.jobname),e(time(r.start_time)),e(time(r.end_time)),e(r.status)]));
  return B.shell('admin','automation',heading+B.stats([['Automation',jobs.length],['Aktif',jobs.filter(j=>j.enabled&&cron.some(c=>c.active&&c.name===(j.job_name==='recurring'?'ngekosaja-generate-recurring-invoices':'ngekosaja-generate-payment-reminders'))).length],['Riwayat ditampilkan',runs.length],['Retensi log','30 hari']])+`<div class="b-two">${cards}</div>`+B.panel('Riwayat eksekusi',history)+B.panel('Status scheduler',`<p>Cron ${data.cron_installed?'tersedia':'belum diaktifkan'} · Zona waktu ${e(data.scheduler_timezone||'belum terverifikasi')}.</p>${cronRuns}`)+B.panel('Informasi operator','<p>Halaman ini hanya untuk monitoring. Eksekusi manual, dry-run dan aktivasi jadwal dilakukan operator melalui Supabase Dashboard. Hak administrator website tidak memberikan akses menjalankan job lintas akun.</p>')+(errors?B.panel('Ringkasan kendala',errors):''));
 };
 document.addEventListener('click',event=>{if(!event.target.closest('[data-auto-action="refresh"]')||A.mode!=='connected')return;for(const key of [...B.cache.keys()])if(key.startsWith(B.scope()+':route:'))B.cache.delete(key);N.render();});
})(window.NA,window.NB,window.NK,window.NAuto);
