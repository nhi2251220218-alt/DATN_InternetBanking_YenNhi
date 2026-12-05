const { Builder, By, until } = require('selenium-webdriver');

async function statisticsTest() {

    let driver = await new Builder()
        .forBrowser('chrome')
        .build();

    try {

        // Đăng nhập trước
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
        console.log("✓ Đã bấm đăng nhập");

        await driver.wait(until.urlContains("dashboard"), 10000);
        console.log("✓ Vào Dashboard thành công");

        // Vào trang Thống kê
        await driver.get('http://localhost:3000/statistics');
        console.log("✓ Vào trang Thống kê");

        // Kiểm tra biểu đồ / tiêu đề thống kê hiển thị
        await driver.wait(
            until.elementLocated(By.xpath("//*[contains(text(),'Thống kê chi tiêu')]")),
            10000
        );

        console.log("✅ TEST PASS: Xem trang Thống kê thành công");

    } catch (error) {
        console.log("❌ TEST FAIL: Xem thống kê thất bại");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}

statisticsTest();