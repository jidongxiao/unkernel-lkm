typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);

volatile uint32_t module_counter = 0x12345678;

int module_init(void)
{
    kw_module_print("module_init() called.");

    module_counter = 100;

    return 0;
}

void module_exit(void)
{
    kw_module_print("module_exit() called.");

    module_counter = 0;
}

uint32_t module_get_counter(void)
{
    return module_counter;
}

uint32_t module_increment_counter(void)
{
    return ++module_counter;
}
