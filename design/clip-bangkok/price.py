# Wallet price of the demo runs from the request log (baht per 1M tokens; a request of 272K tokens or more: input and cache x2, output x1.5)
P={'chatgpt-6.2-sol':(12.35,61.65,.6175),'chatgpt-6.3-astra':(51.75,258.75,5.175)}
def price(m,tin,tcr,tout,bt=0,bc=0,bo=0):
    i,o,c=P[m]; f=lambda a,b,d:(a*i+b*c+d*o)/1e6; g=lambda a,b,d:(a*i*2+b*c*2+d*o*1.5)/1e6
    return f(tin-tcr-(bt-bc),tcr-bc,tout-bo)+g(bt-bc,bc,bo)
if __name__=='__main__': print('r1',round(price('chatgpt-6.2-sol',8748042,7404672,82619,1215399,1020928,1270),2))
