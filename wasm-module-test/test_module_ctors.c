typedef unsigned int uint32_t;

extern int kw_module_print(const char *message);

volatile uint32_t module_value = 100;
volatile uint32_t constructor_count;
volatile uint32_t destructor_count;

__attribute__((constructor))
static void module_constructor(void)
{
    module_value += 10;
    constructor_count++;
    kw_module_print("Global constructor executed.");
}

__attribute__((destructor))
static void module_destructor(void)
{
    module_value += 100;
    destructor_count++;
    kw_module_print("Global destructor executed.");
}

uint32_t module_get_value(void)
{
    return module_value;
}

uint32_t module_get_constructor_count(void)
{
    return constructor_count;
}

uint32_t module_get_destructor_count(void)
{
    return destructor_count;
}
