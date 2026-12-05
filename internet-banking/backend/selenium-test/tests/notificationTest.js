const { Builder, By, until } = require('selenium-webdriver');

async function notificationTest() {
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

        // Bấm chuông thông báo
        await driver.wait(
            until.elementLocated(By.xpath("//button[@aria-label='Thông báo']")),
            10000
        ).click();
        console.log("✓ Đã bấm chuông thông báo");

        // Kiểm tra bảng thông báo mở ra (có tiêu đề "Thông báo")
        await driver.wait(
            until.elementLocated(By.xpath("//*[contains(text(),'Thông báo')]")),
            10000
        );
        console.log("✅ TEST PASS: Mở bảng thông báo thành công");

    } catch (error) {
        console.log("❌ TEST FAIL: Thông báo lỗi");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}
notificationTest();