const { Builder, By, until } = require('selenium-webdriver');

async function auditLogTest() {
    let driver = await new Builder().forBrowser('chrome').build();
    try {
        // JS-click để bấm được cả phần tử ẩn (sidebar thu gọn)
        const jsClick = async (xpath) => {
            const el = await driver.wait(until.elementLocated(By.xpath(xpath)), 10000);
            await driver.executeScript("arguments[0].click();", el);
        };

// Đăng nhập admin
        await driver.get('http://localhost:3000/login');
        await driver.manage().window().maximize();
        await driver.sleep(2000);

        await driver.wait(
            until.elementLocated(By.xpath("//input[@placeholder='example@email.com']")),
            10000
        ).sendKeys("admin@ynbanking.com");
        console.log("✓ Nhập email admin");

        await driver.findElement(By.xpath("//input[@placeholder='••••••••••']"))
            .sendKeys("Admin@123456");
        console.log("✓ Nhập mật khẩu admin");

        await driver.findElement(By.xpath("//button[contains(.,'Quản trị viên')]")).click();
        console.log("✓ Chọn quyền Quản trị viên");

        await driver.findElement(By.xpath("//button[contains(.,'Đăng nhập')]")).click();
        console.log("✓ Đã bấm đăng nhập");

        await driver.wait(
            until.elementLocated(By.xpath("//*[contains(@class,'nav-item')][contains(.,'Nạp / rút tiền')]")),
            10000
        );
        console.log("✓ Vào trang quản trị thành công");

        // Vào tab Nhật ký hoạt động (JS-click vì sidebar thu gọn)
        await jsClick("//*[contains(@class,'nav-item')][contains(.,'Nhật ký hoạt động')]");
        console.log("✓ Vào tab Nhật ký hoạt động");
        await driver.sleep(1500);

        // Kiểm tra bảng nhật ký hiển thị
        await driver.wait(
            until.elementLocated(By.xpath("//th[contains(text(),'Hành động')]")),
            10000
        );
        await driver.wait(
            until.elementLocated(By.xpath("//th[contains(text(),'Người thực hiện')]")),
            10000
        );
        console.log("✅ TEST PASS: Xem nhật ký hoạt động thành công");

    } catch (error) {
        console.log("❌ TEST FAIL: Xem nhật ký thất bại");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}
auditLogTest();