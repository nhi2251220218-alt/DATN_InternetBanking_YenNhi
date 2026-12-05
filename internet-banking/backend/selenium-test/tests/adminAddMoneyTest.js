const { Builder, By, until } = require('selenium-webdriver');

async function adminAddMoneyTest() {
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

        // Vào tab Nạp / rút tiền (JS-click vì sidebar thu gọn)
        await jsClick("//*[contains(@class,'nav-item')][contains(.,'Nạp / rút tiền')]");
        console.log("✓ Vào tab Nạp / rút tiền");
        await driver.sleep(1500);

        // Bấm nút "Nạp tiền" ở người dùng đầu tiên
        await jsClick("(//button[contains(.,'Nạp tiền')])[1]");
        console.log("✓ Bấm Nạp tiền cho người dùng");
        await driver.sleep(1000);

        // Nhập số tiền trong modal
        let input = await driver.wait(until.elementLocated(By.className("money-input")), 10000);
        await input.sendKeys("50000");
        console.log("✓ Nhập số tiền 50,000 ₫");

        // Xác nhận nạp tiền
        await jsClick("//button[contains(.,'Xác nhận nạp tiền')]");
        console.log("✓ Bấm Xác nhận nạp tiền");

        // Thành công thì modal tự đóng -> ô nhập số tiền biến mất.
        // Nếu thất bại (vd số dư không đủ) thì modal vẫn mở -> sẽ timeout -> FAIL.
        await driver.wait(async () => {
            const els = await driver.findElements(By.className("money-input"));
            return els.length === 0;
        }, 10000);
        console.log("✅ TEST PASS: Admin nạp tiền cho người dùng thành công");

    } catch (error) {
        console.log("❌ TEST FAIL: Nạp tiền thất bại");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}
adminAddMoneyTest();