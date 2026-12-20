"""Independently scan the rendered QR modules. Requires numpy and opencv-python."""
import json, subprocess, sys
import cv2, numpy as np
items=json.loads(subprocess.check_output(['node','checks/qr.js',*sys.argv[1:]]))
for case in items:
    image=np.pad(np.array(case['rows'],dtype=np.uint8),4,constant_values=255)
    image=np.repeat(np.repeat(image,4,0),4,1)
    data,_,_=cv2.QRCodeDetector().detectAndDecode(image)
    print(len(case['uri']),data==case['uri'])
    case['ok']=data==case['uri']
assert all(x['ok'] for x in items)
print('Decoded',len(items),'QR codes, all byte-exact.')
