# Runs the evening digest's automation the way Home Assistant would, against made-up evenings, and prints what each phone was sent.
# A stand-in, not Home Assistant: it knows only the template functions the automations it is given use (digest.ts, approve.ts, cues.ts,
# and since batch 3 the nightly artwork's, nightly.ts, up to what it sends the cloud model). The real thing is tried on the live system
# when the piece is deployed. An automation's own `variables` are set first, as Home Assistant does.
# In: JSON on stdin, { automation, scenarios: [{ name, now, states, responses }] }. Out: JSON, one { name, title, message, sent, error } each.
import ast, json, re, sys
from datetime import datetime, timedelta, timezone
from jinja2.sandbox import ImmutableSandboxedEnvironment

TZ = timezone(timedelta(hours=8))

def make_env(now, S):
    env = ImmutableSandboxedEnvironment()
    class _St:
        def __init__(self, e): self.state = S[e]['state']; self.attributes = S[e].get('attributes') or {}; self.last_changed = datetime.fromisoformat(S[e]['last_changed']) if S[e].get('last_changed') else now
    class _States:
        # states('x') and states['x'], as in Home Assistant (the second gives the state object: .state, .last_changed)
        def __call__(self, e): return S[e]['state'] if e in S else 'unknown'
        def __getitem__(self, e): return _St(e) if e in S else None
    states = _States()
    def state_attr(e, a): return (S.get(e, {}).get('attributes') or {}).get(a)
    def has_value(e): return e in S and S[e]['state'] not in ('unknown', 'unavailable')
    def today_at(t='00:00'):
        h, m = [int(x) for x in t.split(':')[:2]]
        return now.replace(hour=h, minute=m, second=0, microsecond=0)
    def as_datetime(v):
        if isinstance(v, datetime): return v
        return datetime.fromisoformat(str(v))
    def as_local(d): return d.astimezone(TZ) if d.tzinfo else d.replace(tzinfo=TZ)
    def timestamp_custom(v, fmt='%Y-%m-%d %H:%M:%S', local=True, default=None):
        try: return datetime.fromtimestamp(float(v), TZ if local else timezone.utc).strftime(fmt)
        except Exception: return v if default is None else default
    def to_float(v, default=0.0):
        try: return float(v)
        except Exception: return default
    def to_int(v, default=0):
        try: return int(float(v))
        except Exception: return default
    # (0.39.3) as_timestamp(value, default), as in Home Assistant: a time with no zone is local time
    def as_timestamp(v, default=None):
        try: d = v if isinstance(v, datetime) else datetime.fromisoformat(str(v)); return (d if d.tzinfo else d.replace(tzinfo=TZ)).timestamp()
        except Exception: return default
    env.globals.update(as_timestamp=as_timestamp)
    env.globals.update(now=lambda: now, today_at=today_at, timedelta=timedelta, states=states, state_attr=state_attr, has_value=has_value,
                       as_datetime=as_datetime, strptime=lambda s, f: datetime.strptime(s, f))
    # (batch 26) Home Assistant's regex_replace(value, find, replace, ignorecase)
    def regex_replace(v, find='', replace='', ignorecase=False): import re as _re; return _re.sub(find, replace, str(v), flags=_re.I if ignorecase else 0)
    # (batch 35) bool(default) and is_number, as in Home Assistant
    def to_bool(v, default=False):
        if isinstance(v, bool): return v
        t = str(v).strip().lower()
        return True if t in ('true', 'yes', 'on', 'enable', '1') else False if t in ('false', 'no', 'off', 'disable', '0', 'none') else default
    def is_number(v):
        try: f = float(v); return f == f and f not in (float('inf'), float('-inf'))
        except Exception: return False
    env.filters.update(bool=to_bool, is_number=is_number)
    env.tests.update(number=is_number)
    env.filters.update(regex_replace=regex_replace, as_local=as_local, timestamp_custom=timestamp_custom, from_json=lambda s: json.loads(s), float=to_float, int=to_int, as_datetime=as_datetime)
    def render(t, v):
        if not isinstance(t, str) or '{' not in t: return t
        out = env.from_string(t).render(**v)
        # Home Assistant turns a result that reads as a number, list or map into one. (batch 35) As Home Assistant does: a number only
        # when the text reads as one with no leading zero ("+10" and "10" are 10; "007" and "1e3" stay text)
        try:
            lit = ast.literal_eval(out)
            if isinstance(lit, (str, complex)): return out
            if isinstance(lit, (int, float)) and not isinstance(lit, bool) and not re.match(r'^[+-]?(?!0\d)\d*(?:\.\d*)?$', out): return out
            return lit
        except Exception: pass
        return out
    def deep(x, v): return {k: deep(y, v) for k, y in x.items()} if isinstance(x, dict) else [deep(y, v) for y in x] if isinstance(x, list) else render(x, v)
    import re
    env.filters.update(regex_findall_index=lambda v, pat, index=0: re.findall(pat, str(v))[index])
    fl = lambda ic: re.I if ic else 0
    env.tests.update(match=lambda v, pat, ignorecase=False: re.match(pat, str(v), fl(ignorecase)) is not None, search=lambda v, pat, ignorecase=False: re.search(pat, str(v), fl(ignorecase)) is not None)
    env.filters.update(regex_findall=lambda v, find='', ignorecase=False: re.findall(find, str(v), fl(ignorecase)), to_json=lambda v: json.dumps(v, ensure_ascii=False))
    return env, render, deep

def run(auto, sc):
    now = datetime.fromisoformat(sc['now']).astimezone(TZ)
    S = sc.get('states', {})
    env, render, deep = make_env(now, S)
    v, sent, asked = dict(sc.get('vars') or {}), [], []
    v.update({k: (deep(t, v)) for k, t in (auto.get('variables') or {}).items()})
    class Stop(Exception): pass
    def truth(conds):
        return all(render(c['value_template'], v) is True for c in conds)
    def go(actions):
        for a in actions:
            if 'variables' in a:
                for k, t in a['variables'].items(): v[k] = deep(t, v)  # in order, as Home Assistant does: a later one sees an earlier
            elif 'if' in a:
                go(a['then'] if truth(a['if']) else a.get('else', []))
            elif 'stop' in a:
                raise Stop(a['stop'])
            elif 'condition' in a:
                # (batch 46) a condition among the actions ends the run quietly when it is false, as Home Assistant does
                if not truth([a]): raise Stop('condition')
            elif 'repeat' in a:
                for item in (render(a['repeat']['for_each'], v) or []):
                    v['repeat'] = {'item': item}; go(a['repeat']['sequence'])
            elif 'response_variable' in a:
                asked.append({'action': a['action'], 'target': deep(a.get('target') or {}, v), 'data': deep(a.get('data', {}), v)})
                r = (sc.get('responses') or {}).get(a['response_variable'])
                if r is not None: v[a['response_variable']] = r
                elif not a.get('continue_on_error'): raise RuntimeError('a failed call would stop the automation: ' + a['action'])
            else:
                d = {'to': a['action'], 'target': deep(a.get('target') or {}, v), **deep(a.get('data', {}), v)}
                sent.append(d)
                # (batch 40) the house's points script and a helper's set_value change the kept state, as Home Assistant's would, so a later
                # step can read whether they moved; `pointsFail` lists children whose points call fails
                if d['to'] == 'script.fh_add_points' and d.get('kid') not in (sc.get('pointsFail') or []):
                    e = f"input_number.{d['kid']}_points"
                    if e in S: S[e] = {**S[e], 'state': str(max(0, int(float(S[e]['state'])) + int(float(d.get('points') or 0))))}
                if d['to'] == 'input_number.set_value':
                    e = d['target'].get('entity_id')
                    if e in S: S[e] = {**S[e], 'state': str(d.get('value'))}
    stopped = None
    if not truth(auto.get('conditions') or []): return {'name': sc['name'], 'skipped': True, 'sent': [], 'asked': []}
    try: go(auto['actions'])
    except Stop as e: stopped = str(e)
    return {'name': sc['name'], 'title': v.get('title'), 'message': v.get('message'), 'sent': sent, 'asked': asked, 'stopped': stopped, 'vars': {k: v[k] for k in ('verdict', 'can', 'aid', 'who', 'msg', 'used', 'room', 'school', 'kind') if k in v}}

# (batch 35; batch 36 adds todo.add_item, todo.remove_item and `addFail`, that many new lines refused) A script run as Home Assistant would run it, against kept state: to-do lists, helpers, and `script.fh_add_points` as the house
# has it (it floors each helper at zero and does nothing when the child's points are not a number). One step can be made to fail
# (`fail`: that many runs of script.fh_add_points raise; with continue_on_error the script carries on), and a run can be cut short
# (`crash_after`: Home Assistant restarting after that many service calls; what was written stays). Calls are run one after another,
# as `mode: queued` runs them. In: { script (a path to the YAML, or the script itself), world: { now, states, lists, fail }, calls: [fields…],
# crash_after? }. Out: { answers: [{ answer, stopped, crashed, sent }], world }.
def run_script(job):
    import yaml
    spec = job['script']
    if isinstance(spec, str):
        with open(spec, encoding='utf8') as f: spec = yaml.safe_load(f)
    W = job['world']; S = W.setdefault('states', {}); L = W.setdefault('lists', {})
    now = datetime.fromisoformat(W['now']).astimezone(TZ)
    env, render, deep = make_env(now, S)
    out = []
    class Stop(Exception): pass
    class Crash(Exception): pass
    class HAError(Exception): pass
    class Invalid(Exception): pass
    for call in job['calls']:
        v = dict(call); sent = []; ans = {'answer': None, 'stopped': None, 'crashed': False, 'sent': sent}
        def num(e): return float(S[e]['state']) if e in S else None
        def add_points(d):
            # `fail`: a HomeAssistantError (continue_on_error carries on); `invalid`: a value Home Assistant refuses (an input_number past
            # its max), which continue_on_error does not catch: it ends the run with no answer, after what was already written
            if W.get('fail', 0) > 0: W['fail'] -= 1; raise HAError('script.fh_add_points failed')
            if W.get('invalid', 0) > 0: W['invalid'] -= 1; raise Invalid('value must be at most 100')
            kid = d['kid']; p, l, g = f'input_number.{kid}_points', f'input_number.{kid}_lifetime_points', f'input_number.{kid}_grow'
            if p not in S: return
            def is_n(e): return e in S and render('{{ x | is_number }}', {'x': S[e]['state']}) is True
            if not is_n(p): return
            n, gn, jn = int(float(d.get('points') or 0)), int(float(d.get('grow') or 0)), int(float(d.get('jar') or 0))
            life = d.get('lifetime', True); life = life if isinstance(life, bool) else str(life).lower() == 'true'
            def bump(e, by): S[e]['state'] = str(max(0, int(float(S[e]['state'])) + by))
            if n: bump(p, n)
            # (batch 36's review: `alsoAdd`, another queued run of the points script landing on the same child at the same moment)
            if W.get('alsoAdd'): bump(p, int(W.pop('alsoAdd')))
            if n and life and is_n(l): bump(l, n)
            if gn and is_n(g): bump(g, gn)
            if jn and is_n('input_number.family_jar'): bump('input_number.family_jar', jn)
        def service(a):
            if 'crash_after' in job and job['crash_after'] is not None:
                if job['crash_after'] <= 0: raise Crash()
                job['crash_after'] -= 1
            act = a['action']; t = deep(a.get('target') or {}, v); d = deep(a.get('data') or {}, v)
            sent.append({'to': act, 'target': t, **d})
            ent = t.get('entity_id')
            if act == 'todo.get_items':
                want = d.get('status') or ['needs_action']
                return {ent: {'items': [dict(i) for i in L.get(ent, []) if i['status'] in want]}} if ent in L else None
            if act == 'todo.update_item':
                if ent not in L: raise RuntimeError('no such list')
                it = next((i for i in L[ent] if i['uid'] == d['item'] or i['summary'] == d['item']), None)
                if it is None: raise RuntimeError('no such item')
                if 'status' in d: it['status'] = d['status']
                if 'description' in d: it['description'] = '' if d['description'] is None else str(d['description'])  # (as cv.string does)
                return None
            # (batch 36) a line added (its uid made here, as Home Assistant's local lists do), and a line removed by uid or words
            if act == 'todo.add_item':
                if ent not in L or W.get('addFail', 0) > 0:
                    if W.get('addFail', 0) > 0: W['addFail'] -= 1
                    raise RuntimeError('the list refused the line')
                W['seq'] = W.get('seq', 0) + 1
                L[ent].append({'uid': f'{ent}-new-{W["seq"]}', 'summary': str(d['item']), 'status': 'needs_action', 'description': '' if d.get('description') is None else str(d['description'])})
                return None
            if act == 'todo.remove_item':
                if ent not in L: raise RuntimeError('no such list')
                gone = [d['item']] if not isinstance(d['item'], list) else d['item']
                L[ent] = [i for i in L[ent] if i['uid'] not in gone and i['summary'] not in gone]
                return None
            if act == 'script.fh_add_points': return add_points(d)
            raise RuntimeError('the stand-in does not know ' + act)
        def go(steps):
            for a in steps:
                if 'variables' in a:
                    for k, t in a['variables'].items(): v[k] = deep(t, v)
                elif 'if' in a: go(a['then'] if all(render(c['value_template'], v) is True for c in a['if']) else a.get('else', []))
                elif 'stop' in a:
                    if a.get('response_variable'): ans['answer'] = v.get(a['response_variable'])
                    raise Stop(a['stop'])
                elif 'action' in a:
                    try: r = service(a)
                    except (Crash, Invalid): raise
                    except Exception:
                        if a.get('continue_on_error'): r = None
                        else: raise
                    if a.get('response_variable'):
                        if r is not None: v[a['response_variable']] = r
                        else: v.pop(a['response_variable'], None)
                else: raise RuntimeError('the stand-in does not know the step ' + json.dumps(a)[:80])
        try: go(spec['sequence'])
        except Stop as e: ans['stopped'] = str(e)
        except Crash: ans['crashed'] = True; job['crash_after'] = None  # (the restart cuts that run only; the next runs whole)
        except Exception as e: ans['error'] = f'{type(e).__name__}: {e}'
        out.append(ans)
    return {'answers': out, 'world': W}

job = json.load(sys.stdin)
if 'script' in job:
    print(json.dumps(run_script(job)))
    sys.exit(0)
out = []
for sc in job['scenarios']:
    try: out.append(run(sc.get('automation') or job['automation'], sc))
    except Exception as e: out.append({'name': sc['name'], 'error': f'{type(e).__name__}: {e}'})
print(json.dumps(out))
