const { Builder, By, until } = require('selenium-webdriver');

async function qrPayTest() {
    let driver = await new Builder().forBrowser('chrome').build();
    try {
        // Đăng nhập
        await driver.get('http://localhost:3000/login');
        await driver.manage().window().maximize();
        await driver.sleep(2000);

        await driver.wait(
            until.elementLocated(By.xpath("//input[@placeholder='example@email.com']")),
            10000
        ).sendKeys("Yennhine@gmail.com");
        console.log("✓ Nhập email");

        await driver.findElement(By.xpath("//input[@placeholder='••••••••••']"))
            .sendKeys("111111");
        console.log("✓ Nhập password");

        await driver.findElement(By.xpath("//button[contains(.,'Đăng nhập')]")).click();
        await driver.wait(until.urlContains("dashboard"), 10000);
        console.log("✓ Đăng nhập thành công");

        // Vào trang QR (nhận tiền)
        await driver.get('http://localhost:3000/qr');
        console.log("✓ Vào trang mã QR");

        // Kiểm tra số tài khoản hiển thị kèm mã QR
        await driver.wait(
            until.elementLocated(By.className("qr-account-value")),
            10000
        );
        const stk = await driver.findElement(By.className("qr-account-value")).getText();
        console.log("✓ Số tài khoản hiển thị: " + stk);

        // Kiểm tra ảnh mã QR đã được sinh ra
        await driver.wait(
            until.elementLocated(By.xpath("//img[contains(@src,'data:image')]")),
            10000
        );
        console.log("✅ TEST PASS: Trang QR hiển thị đúng số tài khoản và mã QR");

    } catch (error) {
        console.log("❌ TEST FAIL: Trang QR lỗi");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}
qrPayTest();