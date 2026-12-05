const { Builder, By, until } = require('selenium-webdriver');

async function registerTest() {

    let driver = await new Builder()
        .forBrowser('chrome')
        .build();

    try {

        // Mở trang đăng ký
        await driver.get('http://localhost:3000/register');
        await driver.manage().window().maximize();
        await driver.sleep(2000);

        // Tạo email + số tài khoản NGẪU NHIÊN để mỗi lần chạy không bị trùng
        const unique = Date.now().toString().slice(-9);
        const email = `test${unique}@gmail.com`;
        const accountSuffix = unique; // 9 số, hệ thống tự thêm "0" ở đầu thành 10 số

        // Họ tên
        await driver.wait(
            until.elementLocated(By.xpath("//input[@placeholder='Nguyễn Văn A']")),
            10000
        ).sendKeys("Nguyễn Văn Test");
        console.log("✓ Nhập họ tên");

        // Số điện thoại
        await driver.findElement(By.xpath("//input[@placeholder='0901 234 567']"))
            .sendKeys("0901234567");
        console.log("✓ Nhập số điện thoại");

        // Email
        await driver.findElement(By.xpath("//input[@placeholder='ten@email.com']"))
            .sendKeys(email);
        console.log("✓ Nhập email: " + email);

        // Số tài khoản tự chọn (9 số, prefix 0 có sẵn)
        await driver.findElement(By.xpath("//input[@placeholder='xxxxxxxxx']"))
            .sendKeys(accountSuffix);
        console.log("✓ Chọn số tài khoản: 0" + accountSuffix);

        // Mật khẩu đăng nhập (>= 8 ký tự)
        await driver.findElement(By.xpath("//input[@placeholder='Tối thiểu 8 ký tự']"))
            .sendKeys("Test@12345");
        console.log("✓ Nhập mật khẩu đăng nhập");

        // Mật khẩu chuyển tiền (phải KHÁC mật khẩu đăng nhập)
        await driver.findElement(By.xpath("//input[@placeholder='Khác với mật khẩu đăng nhập']"))
            .sendKeys("Pay@67890");
        console.log("✓ Nhập mật khẩu chuyển tiền");

        // Bấm TẠO TÀI KHOẢN
        await driver.findElement(By.xpath("//button[contains(.,'TẠO TÀI KHOẢN')]")).click();
        console.log("✓ Đã bấm Tạo tài khoản");

        // Chờ hiện màn hình thành công
        await driver.wait(
            until.elementLocated(By.xpath("//*[contains(text(),'Tạo tài khoản thành công')]")),
            10000
        );

        console.log("✅ TEST PASS: Đăng ký tài khoản thành công");

    } catch (error) {
        console.log("❌ TEST FAIL: Đăng ký thất bại");
        console.log(error.message);
    } finally {
        await driver.sleep(3000);
        await driver.quit();
    }
}

registerTest();