// Illustrative Connected catalogue content. No Auth creation, financial fixtures or network.
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
export const target = {ref:'wfmhsbdfdcugxblqsaob', name:'ngekosaja-development'};
export const batch = 'connected-catalogue-20-v1';
const id = label => {
  const h=createHash('sha256').update(`${batch}:${label}`).digest('hex');
  return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;
};
const areas = [
  ['Tanjung Duren','Taman','Anggrek','Duren','Teduh'],
  ['Grogol','Cendana','Ruang','Sahabat','Harmoni'],
  ['Tomang','Paviliun','Seroja','Senja','Mentari'],
  ['Kebon Jeruk','Asri','Beringin','Rindang','Nirmala'],
  ['Palmerah','Teras','Sakura','Loka','Puspa']
];
const features = [
  ['wifi','furniture','shared_kitchen','parking'],
  ['wifi','ac','furniture','private_bathroom'],
  ['wifi','ac','furniture','private_bathroom','shared_kitchen'],
  ['wifi','ac','furniture','private_bathroom','parking','laundry']
];
export const listings = areas.flatMap(([location,...names],area)=>names.map((name,i)=>{
  const n=area*4+i+1;
  return {
    id:id(`property-${n}`),owner:i%2?'owner-b':'owner-a',name:`Kos ${name} ${location}`,location,
    address:`Area ${location}, Jakarta Barat (alamat ilustrasi)`,
    description:`Pilihan kamar ${['praktis untuk mahasiswa','nyaman untuk bekerja dan beristirahat','dengan ruang pribadi yang tertata','untuk aktivitas harian yang lebih tenang'][i]} di area ${location}. ${i?'AC dan kamar mandi dalam tersedia.':'Tersedia dapur bersama dan area parkir.'} Listing contoh untuk presentasi NgekosAja.com; nama, alamat, harga, ketersediaan, dan foto bersifat ilustrasi, bukan penawaran sewa terverifikasi.`,
    base_rent:[900000,1400000,1850000,2500000][i]+[200000,0,300000,100000,50000][area],
    gender_policy:['mixed','female','male','mixed'][i],room_size:['3 × 3 m','3 × 4 m','3.5 × 4 m','4 × 4 m'][i],
    publication_status:'published',facilities:features[i],
    images:[`assets/images/room-${(n-1)%12+1}.jpg`,'assets/images/bathroom.jpg',i%2?'assets/images/room-2.jpg':'assets/images/kitchen.jpg'].map((image_path,position)=>({id:id(`image-${n}-${position}`),image_path,position,alt_text:`Foto ilustrasi ${position?'fasilitas':'kamar'} ${name}`})),
    rules:['Jaga ketenangan dan kebersihan area bersama.','Tamu mengikuti ketentuan dan jam kunjungan pengelola.'].map((rule_text,position)=>({id:id(`rule-${n}-${position}`),rule_text,position})),
    landmarks:[{id:id(`landmark-${n}`),name:`Pusat aktivitas ${location}`,distance_label:'Sekitar 10 menit berjalan kaki (ilustrasi)',is_illustrative:true}],
    rooms:Array.from({length:6},(_,r)=>({id:id(`room-${n}-${r}`),number:`${r+1}`.padStart(2,'0'),room_type:i===3?'Deluxe':'Standard',rent:[900000,1400000,1850000,2500000][i]+[200000,0,300000,100000,50000][area],operational_status:r===5?'maintenance':'available'}))
  };
}));
const literal = value => `'${String(value).replaceAll("'","''")}'`;
const ids=listings.map(p=>literal(p.id)+'::uuid').join(',');
export const counts = {
  properties:listings.length,rooms:listings.reduce((n,p)=>n+p.rooms.length,0),
  available_rooms:listings.reduce((n,p)=>n+p.rooms.filter(r=>r.operational_status==='available').length,0),
  property_images:listings.reduce((n,p)=>n+p.images.length,0),property_rules:listings.reduce((n,p)=>n+p.rules.length,0),
  property_landmarks:listings.length,property_facilities:listings.reduce((n,p)=>n+p.facilities.length,0)
};
export function validateContent(){
  if(listings.length!==20||new Set(listings.map(p=>p.id)).size!==20)throw Error('INVALID_LISTING_COUNT');
  for(const p of listings){
    if(p.name.length>100||p.description.length>4000||p.rooms.some(r=>r.rent!==p.base_rent))throw Error('INVALID_LISTING_CONTENT');
    for(const image of p.images)if(!/^assets\/images\/[a-z0-9-]+\.jpg$/.test(image.image_path)||!existsSync(image.image_path))throw Error('LOCAL_IMAGE_MISSING');
  }
}
export function preflightSQL(){return `select json_build_object(
 'published_listings',(select count(*) from public.properties where publication_status='published'),
 'migrations',(select count(*) from supabase_migrations.schema_migrations),
 'target_properties',(select count(*) from public.properties where id in (${ids})),
 'target_name_collisions',(select count(*) from public.properties where name in (${listings.map(p=>literal(p.name)).join(',')}) and id not in (${ids})),
 'owners',(select coalesce(json_agg(json_build_object('key',o.key,'ready',exists(
   select 1 from auth.users u join public.profiles p on p.id=u.id join public.user_roles r on r.user_id=u.id and r.role='owner'
   where lower(u.email)='dev-'||o.key||'@ngekosaja.test' and u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1'))),'[]') from (values ('owner-a'),('owner-b')) o(key)),
 'facility_codes',(select coalesce(json_agg(code order by code),'[]') from public.facilities),
 'rls_enabled',(select bool_and(relrowsecurity) from pg_class where oid in ('public.properties'::regclass,'public.rooms'::regclass,'public.property_images'::regclass,'public.property_facilities'::regclass,'public.property_rules'::regclass,'public.property_landmarks'::regclass))
 ) as catalogue_preflight;`;}
function insert(table,row){const keys=Object.keys(row);return `insert into public.${table} (${keys.join(',')}) values (${keys.map(k=>typeof row[k]==='number'?row[k]:literal(row[k])).join(',')});`;}
export function verificationSQL(){return `select json_build_object(
 ${Object.entries({properties:'properties',rooms:'rooms',property_images:'property_images',property_rules:'property_rules',property_landmarks:'property_landmarks',property_facilities:'property_facilities'}).map(([key,table])=>`'${key}',(select count(*) from public.${table} where ${table==='properties'?'id':'property_id'} in (${ids}))`).join(',\n')},
 'published',(select count(*) from public.properties where id in (${ids}) and publication_status='published'),
 'available_rooms',(select count(*) from public.rooms r where r.property_id in (${ids}) and r.operational_status='available' and not exists(select 1 from public.rental_agreements a where a.room_id=r.id and a.status='active')),
 'new_agreements',(select count(*) from public.rental_agreements a join public.rooms r on r.id=a.room_id where r.property_id in (${ids})),
 'promoted',(select count(*) from public.boost_campaigns where property_id in (${ids}))
 ) as catalogue_verification;`;}
export function applySQL(){
  const statements=[];
  for(const p of listings){
    const {owner,facilities,images,rules,landmarks,rooms,...row}=p;
    const property=insert('properties',{...row,owner_id:'OWNER_PLACEHOLDER'}).replace("'OWNER_PLACEHOLDER'",owner==='owner-a'?'owner_a':'owner_b');
    statements.push(property,...images.map(im=>insert('property_images',{...im,property_id:p.id})),...rules.map(r=>insert('property_rules',{...r,property_id:p.id})),...landmarks.map(l=>insert('property_landmarks',{...l,is_illustrative:'true',property_id:p.id})),...rooms.map(r=>insert('rooms',{...r,property_id:p.id})),...facilities.map(code=>`insert into public.property_facilities (id,property_id,facility_id) select ${literal(id(`${p.id}:${code}`))}::uuid,${literal(p.id)}::uuid,id from public.facilities where code=${literal(code)};`));
  }
  return `-- INSERT ONLY: 20 illustrative Connected listings. No schema/Auth/financial changes.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='30s';
select pg_advisory_xact_lock(hashtextextended('${batch}',0));
select set_config('request.jwt.claim.role','service_role',true),set_config('request.jwt.claim.sub','',true);
do $catalogue$
declare owner_a uuid; owner_b uuid;
begin
 select u.id into strict owner_a from auth.users u join public.profiles p on p.id=u.id join public.user_roles r on r.user_id=u.id and r.role='owner' where lower(u.email)='dev-owner-a@ngekosaja.test' and u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1';
 select u.id into strict owner_b from auth.users u join public.profiles p on p.id=u.id join public.user_roles r on r.user_id=u.id and r.role='owner' where lower(u.email)='dev-owner-b@ngekosaja.test' and u.raw_app_meta_data->>'development_fixture'='ngekosaja-development-auth-v1';
 if owner_a=owner_b then raise exception 'DISTINCT_DEVELOPMENT_OWNERS_REQUIRED';end if;
 if exists(select 1 from public.properties where id in (${ids}) or name in (${listings.map(p=>literal(p.name)).join(',')})) then raise exception 'CATALOGUE_ALREADY_PRESENT_OR_COLLISION_REVIEW_REQUIRED';end if;
 if (select count(*) from public.facilities where code in ('wifi','ac','private_bathroom','furniture','shared_kitchen','parking','laundry'))<>7 then raise exception 'FACILITY_MASTER_INCOMPLETE';end if;
 ${statements.join('\n ')}
 if (select count(*) from public.properties where id in (${ids}) and publication_status='published')<>20 then raise exception 'PUBLIC_CATALOGUE_VERIFICATION_FAILED';end if;
 if (select count(*) from public.rooms where property_id in (${ids}) and operational_status='available')<>100 then raise exception 'ROOM_AVAILABILITY_MISMATCH';end if;
end $catalogue$;
${verificationSQL()}
commit;
`;}
export function fingerprint(sql=applySQL()){return createHash('sha256').update(JSON.stringify({target,batch,listings,sql})).digest('hex');}
