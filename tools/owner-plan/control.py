"""Root-only local control CLI for the private SSH transport. Credentials are accepted on stdin only."""
import http.client
import json
import os
import socket
import sys

class Local(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(47)
        self.sock.connect('/run/owner-plan/control.sock')

def main():
    if os.geteuid() != 0:
        raise PermissionError()
    profile, action = sys.argv[1:]
    if profile not in ('family', 'life') or action not in ('link', 'resume', 'status', 'disconnect'):
        raise ValueError()
    body = sys.stdin.buffer.read(131073)
    if len(body)>131072:
        raise ValueError()
    conn=Local('localhost')
    try:
        conn.request('POST', '/'+profile+'/'+action, body or b'{}', {'Content-Type':'application/json'})
        res=conn.getresponse()
        value=json.loads(res.read(131072))
        result={k:v for k,v in value.items() if k in ('host','prior','connected','ready','reason','model','lastUsed','email','models','error','revoked')}
        if res.status != 200:
            result={'error':result.get('error','unavailable')}
        print(json.dumps(result))
    finally:
        conn.close()

if __name__=='__main__':
    try:
        main()
    except Exception:
        print('{"error":"control_unavailable"}')
        sys.exit(1)
