"""Build a P6-like XER (25 Nov 2026) from baseline.json so T03 can run without the real file.
Run: python3 -I tests/make_xer.py  -> tests/fixture_25nov.xer"""
import json,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B=json.load(open(os.path.join(R,'baseline.json')))
T=[];row=lambda *v:T.append('%R\t'+'\t'.join(str(x) for x in v))
def tab(n,f):T.append('%T\t'+n);T.append('%F\t'+'\t'.join(f))
tab('PROJECT',['proj_id','proj_short_name','last_recalc_date']);row(1,B['proj'],B['dd']+' 17:00')
tab('PROJWBS',['wbs_id','parent_wbs_id','wbs_name']);W={};row(1,'','PROJECT');row(2,1,'CONSTRUCTION');n=3
for a in B['acts']:
  if a['lvl'] not in W:W[a['lvl']]=n;row(n,2,a['lvl']);n+=1
  k=(a['lvl'],a['area'])
  if k not in W:W[k]=n;row(n,W[a['lvl']],a['area']);n+=1
CT=['Combine System','Trade Romp 3&4','Scope of Works','Romp'];F=['sys','trade','scope','romp']
tab('ACTVTYPE',['actv_code_type_id','actv_code_type']);[row(i+1,t) for i,t in enumerate(CT)]
tab('ACTVCODE',['actv_code_id','actv_code_type_id','short_name']);C={};c=1
for a in B['acts']:
  for i,f in enumerate(F):
    if a[f] and (i,a[f]) not in C:C[(i,a[f])]=c;row(c,i+1,a[f]);c+=1
tab('TASKACTV',['task_id','actv_code_id'])
for t,a in enumerate(B['acts'],1):
  for i,f in enumerate(F):
    if a[f]:row(t,C[(i,a[f])])
ST={'N':'TK_NotStart','A':'TK_Active','C':'TK_Complete'};d=lambda s:(s+' 08:00') if s else ''
tab('TASK',['task_id','wbs_id','task_code','task_name','task_type','status_code','complete_pct_type','phys_complete_pct','target_drtn_hr_cnt','remain_drtn_hr_cnt','act_start_date','act_end_date','target_start_date','target_end_date','early_start_date','early_end_date'])
for t,a in enumerate(B['acts'],1):
  row(t,W[(a['lvl'],a['area'])],a['id'],a['nm'],'TT_Task',ST[a['st']],'CP_Phys' if a['pt']=='P' else 'CP_Drtn',a['pct'] if a['pt']=='P' else 0,a['od']*8,a['rd']*8,d(a.get('as','')),d(a.get('af','')),d(a['ps']),d(a['pf']),d(a['ps']),d(a['ef']))
T.append('%E')
open(os.path.join(R,'tests','fixture_25nov.xer'),'w',encoding='cp1252',errors='replace',newline='\r\n').write('ERMHDR\t19.12\n'+'\n'.join(T)+'\n')
print(len(B['acts']),'activities')
