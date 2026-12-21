insert into public.social_v8_gift_catalog(name,emoji,points,active,sort_order,global_announcement,animation_seconds)
select v.name,v.emoji,v.points,false,v.sort_order,false,v.seconds
from (values('V9 Kızıl Ay','🌕',150,30,4),('V9 Kutup Yıldızı','🌟',750,31,5),('V9 Kozmik Kurt','🐺',1500,32,6),('V9 Anka','🔥',5000,33,8)) as v(name,emoji,points,sort_order,seconds)
where not exists(select 1 from public.social_v8_gift_catalog g where g.name=v.name);