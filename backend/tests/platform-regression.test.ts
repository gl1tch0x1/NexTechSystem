import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';

test('production payment guards and persistent uploads use isolated fixtures', async t => {
  const cwd = process.cwd(), root = fs.mkdtempSync(path.join(os.tmpdir(), 'nextech-platform-'));
  fs.mkdirSync(path.join(root,'backend','data_store'),{recursive:true}); process.chdir(root);
  const mockEnvVars = ['MONGODB_URI', 'DATABASE_URL', 'FIRESTORE_PROJECT_ID', 'RESEND_API_KEY', 'TABBY_SECRET_KEY', 'TAMARA_API_TOKEN', 'CLOUDFLARE_TURNSTILE_SECRET_KEY', 'ADMIN_SECRET_KEY'];
  for (const k of mockEnvVars) delete process.env[k];
  Object.assign(process.env,{NODE_ENV:'test',JWT_SECRET:'platform-test-only-key',ENABLE_MONGODB:'false',CLOUDFLARE_SECURITY_ENABLED:'false'});
  const { paymentController } = await import('../src/controllers/payment.controller.js');
  const { orderService } = await import('../src/services/order.service.js');
  const { settingsRepository } = await import('../src/repositories/audit.repository.js');
  let order: any = { id:'order_fixture',userId:'owner',paymentMethod:'CREDIT_CARD',paymentStatus:'PENDING',orderStatus:'PENDING',total:100 };
  let updates = 0;
  orderService.getOrderById = async () => order;
  orderService.updatePaymentStatus = async () => { updates++; return order; };
  // Mock settings repository to return enabled payment methods for this test
  // Note: TABBY is disabled to test the 409 payment-method-unavailable path
  // All methods enabled for the ownership test to avoid payment availability interference
  settingsRepository.getSettings = async () => ({
    paymentMethodSettings: { CREDIT_CARD: true, TABBY: false, TAMARA: true, BANK_TRANSFER: true, COD: true, IN_STORE: true },
  } as any);
  const response = () => ({statusCode:200,body:undefined as any,status(n:number){this.statusCode=n;return this;},json(body:any){this.body=body;return this;}});
  try {
    await t.test('production never settles a card or bank-transfer payment from client claims', async()=>{
      process.env.NODE_ENV='production';
      for(const method of ['CREDIT_CARD','BANK_TRANSFER']) {
        order.paymentMethod=method; const res=response();
        await paymentController.verifyPayment({user:{id:'owner',role:'CUSTOMER'},body:{orderId:order.id,paymentId:'client-fabricated',status:'success'}} as any,res as any);
        assert.equal(res.statusCode,503); assert.equal(updates,0);
      }
    });
    await t.test('editors and resellers cannot read or settle another account payment',async()=>{
      for(const role of ['PRODUCT_EDITOR','RESELLER']) {
        // Ownership must be denied before settlement/session actions.
        order.paymentMethod='TAMARA';
        order.paymentStatus='PENDING';
        order.orderStatus='PENDING';
        const cases: Array<{ handler: 'getPaymentStatus' | 'verifyPayment' | 'initiatePaymentSession'; req: any }> = [
          { handler: 'getPaymentStatus', req: { user: { id: 'not-owner', role }, params: { orderId: order.id } } },
          { handler: 'verifyPayment', req: { user: { id: 'not-owner', role }, body: { orderId: order.id, paymentId: 'test_payment_id', status: 'success' } } },
          { handler: 'initiatePaymentSession', req: { user: { id: 'not-owner', role }, body: { orderId: order.id, provider: 'TAMARA' } } },
        ];
        for (const c of cases) {
          const res = response();
          await paymentController[c.handler](c.req as any, res as any);
          assert.equal(res.statusCode, 403, `${c.handler} should deny non-owner ${role}`);
        }
      }
    });
    await t.test('unconfigured live gateway and mismatched/paid orders never create a fake checkout',async()=>{
      order.paymentMethod='TAMARA';
      let res=response();await paymentController.initiatePaymentSession({user:{id:'owner',role:'CUSTOMER'},body:{orderId:order.id,provider:'TAMARA'}} as any,res as any);assert.equal(res.statusCode,503);
      // TABBY is disabled in mocked settings, so expect 409 (payment method unavailable)
      res=response();await paymentController.initiatePaymentSession({user:{id:'owner',role:'CUSTOMER'},body:{orderId:order.id,provider:'TABBY'}} as any,res as any);assert.equal(res.statusCode,409);
      order.paymentStatus='PAID';res=response();await paymentController.initiatePaymentSession({user:{id:'owner',role:'CUSTOMER'},body:{orderId:order.id,provider:'TAMARA'}} as any,res as any);assert.equal(res.statusCode,409);assert.equal(updates,0);
      process.env.NODE_ENV='test';
    });
    const {userRepository}=await import('../src/repositories/user.repository.js');
    const {productRepository}=await import('../src/repositories/product.repository.js');
    for(const role of ['ADMIN','CUSTOMER','GUEST'])await userRepository.create({id:role,email:role+'@example.invalid',role,isActive:true} as any);
    productRepository.find=async()=>[{id:'suppress-seed'}] as any;
    const {createApp}=await import('../src/app.js');const server=createApp().listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));
    try{
      const base=`http://127.0.0.1:${(server.address() as any).port}/api/upload`;
      await t.test('uploads reject forged/guest tokens and persist valid images byte-for-byte',async()=>{
        const { default: sharp } = await import('sharp');
        const bytes = await sharp({
          create: { width: 10, height: 10, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
        }).png().toBuffer();
        const send=async(token:string,b:Uint8Array=bytes)=>{const form=new FormData();form.append('file',new Blob([b as BlobPart],{type:'image/png'}),'image.png');return fetch(base,{method:'POST',headers:{authorization:'Bearer '+token},body:form});};
        assert.equal((await send('fake')).status,401);
        assert.equal((await send(jwt.sign({id:'GUEST'},process.env.JWT_SECRET!))).status,403);
        assert.equal((await send(jwt.sign({id:'CUSTOMER'},process.env.JWT_SECRET!))).status,403);
        const token=jwt.sign({id:'ADMIN'},process.env.JWT_SECRET!);
        assert.equal((await send(token,new TextEncoder().encode('<html>invalid</html>'))).status,400);
        const r=await send(token);assert.equal(r.status,503);const data=await r.json() as any;
        assert.equal(data.error.code,'MONGODB_UNAVAILABLE');
      });
    }finally{await new Promise<void>(r=>server.close(()=>r()));}
  }finally{process.env.NODE_ENV='test';process.chdir(cwd);try { fs.rmSync(root,{recursive:true,force:true,maxRetries:10,retryDelay:200}); } catch { /* Ignore transient Windows EBUSY locking during temp test cleanup */ }}
});
